from collections import defaultdict
from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.models import Attendance, Diagnostic, Exam, Marks, Question, Reflection, Student


def compute_class_question_stats(db: Session, exam_id: int) -> dict[int, dict[str, Any]]:
    questions = db.query(Question).filter(Question.exam_id == exam_id).all()
    stats: dict[int, dict[str, Any]] = {}
    for q in questions:
        q_marks = db.query(Marks).filter(Marks.question_id == q.id).all()
        if not q_marks:
            stats[q.id] = {
                "question_id": q.question_id,
                "avg_pct": 100.0,
                "loss_rate": 0.0,
                "pct_students_struggling": 0.0,
                "student_count": 0,
            }
            continue
        pcts = [(m.marks_obtained / m.max_marks) * 100.0 if m.max_marks > 0 else 0.0 for m in q_marks]
        avg_pct = sum(pcts) / len(pcts)
        struggling = sum(1 for p in pcts if p < 65.0)
        stats[q.id] = {
            "question_id": q.question_id,
            "avg_pct": round(avg_pct, 1),
            "loss_rate": round(100.0 - avg_pct, 1),
            "pct_students_struggling": round((struggling / len(pcts)) * 100.0, 1),
            "student_count": len(pcts),
        }
    return stats


def _evidence_level(signals: int, marks_lost_pct: float, has_reflection: bool) -> str:
    if has_reflection and signals >= 2 and marks_lost_pct >= 30.0:
        return "Strong evidence"
    if (has_reflection and marks_lost_pct >= 20.0) or signals >= 2:
        return "Moderate evidence"
    return "Limited evidence"


def run_diagnostics_for_student_exam(
    db: Session,
    student: Student,
    exam: Exam,
    class_stats: Optional[dict[int, dict[str, Any]]] = None,
) -> list[Diagnostic]:
    if class_stats is None:
        class_stats = compute_class_question_stats(db, exam.id)

    questions = db.query(Question).filter(Question.exam_id == exam.id).all()
    if not questions:
        return []

    q_ids = [q.id for q in questions]
    marks_by_qid = {
        m.question_id: m
        for m in db.query(Marks)
        .filter(Marks.student_id == student.id, Marks.question_id.in_(q_ids))
        .all()
    }
    refl_by_qid = {
        r.question_id: r
        for r in db.query(Reflection)
        .filter(Reflection.student_id == student.id, Reflection.question_id.in_(q_ids))
        .all()
    }
    att_by_unit = {
        a.unit: a
        for a in db.query(Attendance).filter(Attendance.student_id == student.id).all()
    }

    # Preserve existing diagnostic status (e.g., resolved/refined) by topic if applicable
    existing_diags = (
        db.query(Diagnostic)
        .filter(Diagnostic.student_id == student.id, Diagnostic.exam_id == exam.id)
        .all()
    )
    prior_status_by_topic = {d.topic: d.status for d in existing_diags}

    # Clear active/unrefined diagnostics for regeneration without breaking FK links on plans/quizzes
    for old in existing_diags:
        if not old.recovery_plans:
            db.delete(old)
    db.flush()

    existing_linked_topics = {
        d.topic: d
        for d in db.query(Diagnostic)
        .filter(Diagnostic.student_id == student.id, Diagnostic.exam_id == exam.id)
        .all()
    }

    # Group marks & reflections by (unit, topic)
    topic_buckets: dict[tuple[str, str], list[Question]] = defaultdict(list)
    for q in questions:
        if q.id in marks_by_qid:
            topic_buckets[(q.unit, q.topic)].append(q)

    generated: list[Diagnostic] = []

    for (unit, topic), t_questions in topic_buckets.items():
        total_max = sum(marks_by_qid[q.id].max_marks for q in t_questions)
        total_got = sum(marks_by_qid[q.id].marks_obtained for q in t_questions)
        marks_lost = round(total_max - total_got, 2)
        if total_max <= 0 or marks_lost <= 0:
            continue

        loss_pct = (marks_lost / total_max) * 100.0
        score_pct = (total_got / total_max) * 100.0

        # Ignore tiny noise (< 15% loss on a topic) unless class-wide outlier
        q_class_difficult = [
            q for q in t_questions
            if class_stats.get(q.id, {}).get("avg_pct", 100.0) < 60.0
            or class_stats.get(q.id, {}).get("pct_students_struggling", 0.0) >= 50.0
        ]
        if loss_pct < 15.0 and not q_class_difficult:
            continue

        # Gather reflections in this topic
        topic_reflections = [refl_by_qid[q.id] for q in t_questions if q.id in refl_by_qid]
        refl_types = [r.reflection_type for r in topic_reflections]
        has_reflection = len(refl_types) > 0

        # Check attendance for this unit
        att = att_by_unit.get(unit)
        att_pct = (
            round((att.classes_attended / att.classes_held) * 100.0, 1)
            if att and att.classes_held > 0
            else None
        )
        low_attendance = att_pct is not None and att_pct < 75.0 and score_pct < 70.0

        # Determine dominant suspected cause using Rules A–F
        signals = 0
        cause_parts: list[str] = []
        evidence_parts: list[str] = [
            f"Scored {total_got:g}/{total_max:g} ({score_pct:.0f}%, losing {marks_lost:g} marks) in {unit} — {topic}."
        ]
        reflection_evidence_str = None
        class_evidence_str = None
        recommended_action = ""

        # Count weighted loss per reflection type
        lost_by_refl: dict[str, float] = defaultdict(float)
        for q in t_questions:
            m = marks_by_qid[q.id]
            q_lost = m.max_marks - m.marks_obtained
            if q.id in refl_by_qid and q_lost > 0:
                lost_by_refl[refl_by_qid[q.id].reflection_type] += q_lost

        dominant_refl = (
            max(lost_by_refl.items(), key=lambda item: item[1])[0]
            if lost_by_refl
            else None
        )

        if dominant_refl == "Unsure" and score_pct < 75.0:
            # RULE A
            signals += 1
            cause_parts.append("Conceptual understanding gap")
            reflection_evidence_str = (
                f"You tagged {topic} questions where you lost {lost_by_refl['Unsure']:g} marks as 'Unsure'."
            )
            evidence_parts.append(reflection_evidence_str)
            recommended_action = (
                f"You may be experiencing a conceptual gap in {topic}. Revisit the core principles, take the 3-question diagnostic micro-assessment, and work through guided examples."
            )
        elif dominant_refl == "Ran out of time":
            # RULE B
            signals += 1
            cause_parts.append("Time-management difficulty")
            reflection_evidence_str = (
                f"You reported running out of time on questions accounting for {lost_by_refl['Ran out of time']:g} lost marks."
            )
            evidence_parts.append(reflection_evidence_str)
            recommended_action = (
                f"Your marks loss in {topic} appears linked to pacing rather than lack of effort. Practice timed problem sets and plan question attempt order."
            )
        elif dominant_refl == "Could not recall the concept":
            # RULE C
            signals += 1
            cause_parts.append("Concept recall difficulty")
            reflection_evidence_str = (
                f"You reported difficulty recalling key concepts for {lost_by_refl['Could not recall the concept']:g} lost marks."
            )
            evidence_parts.append(reflection_evidence_str)
            recommended_action = (
                f"Active recall gaps may be affecting {topic}. Build concise summary sheets and test yourself without notes before timed drills."
            )
        elif dominant_refl == "Confident" and score_pct < 75.0:
            # RULE D
            signals += 1
            cause_parts.append("Possible misconception, application error, or careless mistake")
            reflection_evidence_str = (
                f"You felt 'Confident' on {topic}, yet {lost_by_refl['Confident']:g} marks were lost."
            )
            evidence_parts.append(reflection_evidence_str)
            recommended_action = (
                f"You may be experiencing difficulty applying {topic} accurately or overlooking key steps. Review model solutions carefully and verify assumptions with a quick diagnostic quiz."
            )
        else:
            cause_parts.append("Unexplained mark loss (awaiting reflection)")
            reflection_evidence_str = "No post-exam reflection submitted for these questions yet."
            evidence_parts.append(reflection_evidence_str)
            recommended_action = (
                f"Submit your 30-second post-exam reflection for {topic} and take a quick diagnostic check to pinpoint whether the drop is conceptual or pacing-related."
            )

        if loss_pct >= 30.0:
            signals += 1

        # RULE E: Class-wide difficulty
        if q_class_difficult:
            signals += 1
            avg_q_pct = sum(class_stats[q.id]["avg_pct"] for q in q_class_difficult) / len(q_class_difficult)
            class_evidence_str = (
                f"Class-wide pattern: average score on {', '.join(q.question_id for q in q_class_difficult)} was {avg_q_pct:.0f}%, suggesting shared topic difficulty or an unclear prompt."
            )
            evidence_parts.append(class_evidence_str)
            if len(cause_parts) == 1 and "Unexplained" in cause_parts[0]:
                cause_parts[0] = "Class-wide topic difficulty or potentially unclear question"

        # RULE F: Attendance coincidence (explicitly framed as contributing factor, not direct cause)
        if low_attendance and att is not None:
            signals += 1
            att_note = (
                f"Attendance in {unit} was {att.classes_attended}/{att.classes_held} ({att_pct:.0f}%), which may have reduced exposure to key explanations (missed learning opportunities)."
            )
            evidence_parts.append(att_note)
            if "Missed learning opportunities" not in cause_parts:
                cause_parts.append("Missed learning opportunities")

        suspected_cause = " + ".join(cause_parts[:2])
        confidence_level = _evidence_level(signals, loss_pct, has_reflection)
        evidence_text = " ".join(evidence_parts)

        if topic in existing_linked_topics:
            diag = existing_linked_topics[topic]
            diag.unit = unit
            diag.suspected_cause = suspected_cause
            diag.evidence = evidence_text
            diag.reflection_evidence = reflection_evidence_str
            diag.class_evidence = class_evidence_str
            diag.confidence_level = confidence_level
            diag.marks_lost = marks_lost
            diag.recommended_action = recommended_action
        else:
            diag = Diagnostic(
                student_id=student.id,
                exam_id=exam.id,
                unit=unit,
                topic=topic,
                suspected_cause=suspected_cause,
                evidence=evidence_text,
                reflection_evidence=reflection_evidence_str,
                class_evidence=class_evidence_str,
                confidence_level=confidence_level,
                marks_lost=marks_lost,
                recommended_action=recommended_action,
                status=prior_status_by_topic.get(topic, "active"),
            )
            db.add(diag)
        generated.append(diag)

    db.flush()
    return generated


def run_diagnostics_for_exam(db: Session, exam_id: int) -> int:
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        return 0
    class_stats = compute_class_question_stats(db, exam.id)
    q_ids = [q.id for q in db.query(Question).filter(Question.exam_id == exam.id).all()]
    if not q_ids:
        return 0
    student_ids = [
        row[0]
        for row in db.query(Marks.student_id).filter(Marks.question_id.in_(q_ids)).distinct().all()
    ]
    students = db.query(Student).filter(Student.id.in_(student_ids)).all()
    count = 0
    for stu in students:
        diags = run_diagnostics_for_student_exam(db, stu, exam, class_stats=class_stats)
        count += len(diags)
    db.commit()
    return count
