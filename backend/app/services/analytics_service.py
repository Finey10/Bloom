from collections import defaultdict
from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.models import (
    Diagnostic,
    Exam,
    Marks,
    Question,
    Quiz,
    RecoveryPlan,
    Reflection,
    Student,
)


def _select_target_exam(
    db: Session,
    exam_id: Optional[int] = None,
    class_name: Optional[str] = None,
    subject: Optional[str] = None,
) -> Optional[Exam]:
    query = db.query(Exam)
    if exam_id:
        return query.filter(Exam.id == exam_id).first()
    if class_name and class_name != "All":
        query = query.filter(Exam.class_name == class_name)
    if subject and subject != "All":
        query = query.filter(Exam.subject == subject)
    return query.order_by(Exam.created_at.desc()).first()


def get_faculty_overview_and_analytics(
    db: Session,
    exam_id: Optional[int] = None,
    class_name: Optional[str] = None,
    subject: Optional[str] = None,
    unit: Optional[str] = None,
    topic: Optional[str] = None,
    hod_anonymized: bool = False,
) -> dict[str, Any]:
    exams = db.query(Exam).order_by(Exam.created_at.desc()).all()
    if not exams:
        return {
            "has_data": False,
            "selected_exam": None,
            "available_filters": {"classes": [], "subjects": [], "units": [], "topics": [], "exams": []},
            "metrics": None,
            "charts": None,
            "actionable_suggestions": [],
            "hod_anonymized": hod_anonymized,
        }

    target_exam = _select_target_exam(db, exam_id=exam_id, class_name=class_name, subject=subject)
    if not target_exam:
        target_exam = exams[0]

    all_questions = db.query(Question).filter(Question.exam_id == target_exam.id).all()
    all_units = sorted({q.unit for q in all_questions})
    all_topics = sorted({q.topic for q in all_questions})

    filtered_questions = all_questions
    if unit and unit != "All":
        filtered_questions = [q for q in filtered_questions if q.unit == unit]
    if topic and topic != "All":
        filtered_questions = [q for q in filtered_questions if q.topic == topic]

    q_ids = [q.id for q in filtered_questions]
    all_q_ids = [q.id for q in all_questions]

    marks_rows = (
        db.query(Marks).filter(Marks.question_id.in_(q_ids)).all()
        if q_ids
        else []
    )
    all_marks_rows = (
        db.query(Marks).filter(Marks.question_id.in_(all_q_ids)).all()
        if all_q_ids
        else []
    )
    reflections_rows = (
        db.query(Reflection).filter(Reflection.question_id.in_(q_ids)).all()
        if q_ids
        else []
    )

    all_reflections_rows = (
        db.query(Reflection).filter(Reflection.question_id.in_(all_q_ids)).all()
        if all_q_ids
        else []
    )
    not_attempted_pairs = {
        (r.student_id, r.question_id)
        for r in all_reflections_rows
        if r.reflection_type == "Not attempted (Choice)"
    }

    student_ids_in_exam = sorted({m.student_id for m in all_marks_rows})
    students_map = {
        s.id: s for s in db.query(Student).filter(Student.id.in_(student_ids_in_exam)).all()
    }

    # Student totals across the full exam (excluding unchosen optional sub-questions)
    stu_got = defaultdict(float)
    stu_max = defaultdict(float)
    for m in all_marks_rows:
        if (m.student_id, m.question_id) in not_attempted_pairs:
            continue
        stu_got[m.student_id] += m.marks_obtained
        stu_max[m.student_id] += m.max_marks

    total_students = len(student_ids_in_exam)
    exam_max_marks = (
        round(sum(stu_max[sid] for sid in student_ids_in_exam) / total_students, 1)
        if total_students and not_attempted_pairs
        else round(sum(q.max_marks for q in all_questions), 1)
    )
    student_percentages = [
        (stu_got[sid] / stu_max[sid]) * 100.0 if stu_max[sid] > 0 else 0.0
        for sid in student_ids_in_exam
    ]
    average_marks = round(sum(stu_got[sid] for sid in student_ids_in_exam) / total_students, 1) if total_students else 0.0
    average_pct = round(sum(student_percentages) / total_students, 1) if total_students else 0.0
    passed_count = sum(1 for pct in student_percentages if pct >= 40.0)
    class_pass_pct = round((passed_count / total_students) * 100.0, 1) if total_students else 0.0

    # Unit-wise aggregation (excluding unchosen optional sub-questions)
    q_by_id = {q.id: q for q in filtered_questions}
    unit_got = defaultdict(float)
    unit_max = defaultdict(float)
    unit_lost = defaultdict(float)

    for m in marks_rows:
        if (m.student_id, m.question_id) in not_attempted_pairs:
            continue
        q = q_by_id.get(m.question_id)
        if not q:
            continue
        unit_got[q.unit] += m.marks_obtained
        unit_max[q.unit] += m.max_marks
        unit_lost[q.unit] += max(0.0, m.max_marks - m.marks_obtained)

    total_class_marks_lost = sum(unit_lost.values())
    unit_wise_average_marks = []
    marks_lost_by_unit = []
    for u in sorted(unit_max.keys()):
        avg_u_pct = round((unit_got[u] / unit_max[u]) * 100.0, 1) if unit_max[u] > 0 else 0.0
        avg_u_marks = round(unit_got[u] / max(1, total_students), 1)
        u_max_per_stu = round(unit_max[u] / max(1, total_students), 1)
        share_pct = round((unit_lost[u] / total_class_marks_lost) * 100.0, 1) if total_class_marks_lost > 0 else 0.0
        unit_wise_average_marks.append(
            {
                "unit": u,
                "average_marks": avg_u_marks,
                "max_marks": u_max_per_stu,
                "average_percentage": avg_u_pct,
            }
        )
        marks_lost_by_unit.append(
            {
                "unit": u,
                "marks_lost": round(unit_lost[u], 1),
                "share_percentage": share_pct,
                "is_outlier": False,
            }
        )

    most_difficult_unit = "N/A"
    if marks_lost_by_unit:
        outlier = max(marks_lost_by_unit, key=lambda item: item["share_percentage"])
        outlier["is_outlier"] = outlier["share_percentage"] >= 30.0
        most_difficult_unit = outlier["unit"]

    # Question-wise difficulty & confidence calibration (only attempted submissions)
    refl_by_sq = {(r.student_id, r.question_id): r for r in reflections_rows}
    question_wise_difficulty = []
    for q in filtered_questions:
        qm = [m for m in marks_rows if m.question_id == q.id and (m.student_id, q.id) not in not_attempted_pairs]
        if not qm:
            continue
        avg_q = sum(m.marks_obtained for m in qm) / len(qm)
        avg_pct = round((avg_q / q.max_marks) * 100.0, 1) if q.max_marks > 0 else 0.0
        loss_rate = round(100.0 - avg_pct, 1)

        q_refls = [refl_by_sq[(m.student_id, q.id)] for m in qm if (m.student_id, q.id) in refl_by_sq]
        confident_cnt = sum(1 for r in q_refls if r.reflection_type == "Confident")
        confident_rate = round((confident_cnt / len(q_refls)) * 100.0, 1) if q_refls else None
        confident_misconceptions = sum(
            1
            for m in qm
            if (m.student_id, q.id) in refl_by_sq
            and refl_by_sq[(m.student_id, q.id)].reflection_type == "Confident"
            and (m.marks_obtained / m.max_marks) < 0.70
        )

        question_wise_difficulty.append(
            {
                "question_id": q.question_id,
                "unit": q.unit,
                "topic": q.topic,
                "max_marks": q.max_marks,
                "average_marks": round(avg_q, 1),
                "average_percentage": avg_pct,
                "loss_rate": loss_rate,
                "confident_rate": confident_rate,
                "confident_misconceptions": confident_misconceptions,
            }
        )

    # Topic performance heatmap
    topic_got = defaultdict(float)
    topic_max = defaultdict(float)
    topic_lost = defaultdict(float)
    topic_refls = defaultdict(list)

    for m in marks_rows:
        if (m.student_id, m.question_id) in not_attempted_pairs:
            continue
        q = q_by_id.get(m.question_id)
        if not q:
            continue
        topic_got[q.topic] += m.marks_obtained
        topic_max[q.topic] += m.max_marks
        topic_lost[q.topic] += max(0.0, m.max_marks - m.marks_obtained)
        if (m.student_id, q.id) in refl_by_sq:
            topic_refls[q.topic].append(refl_by_sq[(m.student_id, q.id)].reflection_type)

    topic_unit_lookup = {q.topic: q.unit for q in filtered_questions}
    topic_heatmap = []
    for t in sorted(topic_max.keys()):
        avg_t_pct = round((topic_got[t] / topic_max[t]) * 100.0, 1) if topic_max[t] > 0 else 0.0
        loss_t_pct = round(100.0 - avg_t_pct, 1)
        dominant = "No reflections"
        if topic_refls[t]:
            dominant = max(set(topic_refls[t]), key=topic_refls[t].count)
        topic_heatmap.append(
            {
                "topic": t,
                "unit": topic_unit_lookup.get(t, ""),
                "average_percentage": avg_t_pct,
                "loss_percentage": loss_t_pct,
                "total_marks_lost": round(topic_lost[t], 1),
                "dominant_reflection": dominant,
            }
        )
    topic_heatmap.sort(key=lambda x: x["loss_percentage"], reverse=True)

    # Diagnostics & suspected gap distribution
    diag_query = db.query(Diagnostic).filter(Diagnostic.exam_id == target_exam.id)
    if unit and unit != "All":
        diag_query = diag_query.filter(Diagnostic.unit == unit)
    if topic and topic != "All":
        diag_query = diag_query.filter(Diagnostic.topic == topic)
    diagnostics = diag_query.all()

    cause_counts = defaultdict(int)
    for d in diagnostics:
        primary_cause = d.suspected_cause.split(" + ")[0].strip()
        cause_counts[primary_cause] += 1
    total_diags = sum(cause_counts.values())
    suspected_gap_distribution = [
        {
            "cause": cause,
            "count": cnt,
            "percentage": round((cnt / total_diags) * 100.0, 1) if total_diags > 0 else 0.0,
        }
        for cause, cnt in sorted(cause_counts.items(), key=lambda item: item[1], reverse=True)
    ]

    # Students requiring check-in (score < 55% or >= 2 Strong/Moderate diagnostics)
    stu_diags = defaultdict(list)
    for d in db.query(Diagnostic).filter(Diagnostic.exam_id == target_exam.id).all():
        stu_diags[d.student_id].append(d)

    students_requiring_checkins = 0
    for sid in student_ids_in_exam:
        pct = (stu_got[sid] / stu_max[sid]) * 100.0 if stu_max[sid] > 0 else 0.0
        active_high = sum(
            1
            for d in stu_diags[sid]
            if d.status != "resolved" and d.confidence_level in ("Strong evidence", "Moderate evidence")
        )
        if pct < 55.0 or active_high >= 2:
            students_requiring_checkins += 1

    # Recovery plans & verification test progress
    plans = (
        db.query(RecoveryPlan)
        .filter(RecoveryPlan.student_id.in_(student_ids_in_exam))
        .all()
        if student_ids_in_exam
        else []
    )
    total_plans = len(plans)
    total_plan_tasks = sum(len(p.tasks) for p in plans)
    completed_plan_tasks = sum(sum(1 for t in p.tasks if t.is_completed) for p in plans)
    recovery_completion_rate = (
        round((completed_plan_tasks / total_plan_tasks) * 100.0, 1)
        if total_plan_tasks > 0
        else 0.0
    )

    # Stage breakdown for student recovery progress chart
    recovery_quizzes = (
        db.query(Quiz)
        .filter(Quiz.student_id.in_(student_ids_in_exam), Quiz.quiz_type == "recovery")
        .all()
        if student_ids_in_exam
        else []
    )
    verified_students = {
        q.student_id for q in recovery_quizzes if q.attempts
    }
    in_plan_students = {p.student_id for p in plans}
    diag_quiz_students = {
        q.student_id
        for q in db.query(Quiz)
        .filter(Quiz.student_id.in_(student_ids_in_exam), Quiz.quiz_type == "diagnostic")
        .all()
        if q.attempts
    }

    student_recovery_progress = [
        {"stage": "Needs Check-In", "count": students_requiring_checkins},
        {"stage": "Diagnostic Quiz Taken", "count": len(diag_quiz_students)},
        {"stage": "Active Recovery Plan", "count": len(in_plan_students)},
        {"stage": "Recovery Verified", "count": len(verified_students)},
    ]

    # Actionable suggestions grounded in real metrics
    suggestions = []
    if marks_lost_by_unit:
        top_u = max(marks_lost_by_unit, key=lambda x: x["share_percentage"])
        suggestions.append(
            f"{top_u['unit']} accounts for {top_u['share_percentage']:.0f}% of total class marks lost. Consider organizing a targeted revision session."
        )
    high_misconception_qs = [q for q in question_wise_difficulty if q["confident_misconceptions"] >= 3]
    if high_misconception_qs:
        q0 = high_misconception_qs[0]
        suggestions.append(
            f"{q0['confident_misconceptions']} students felt confident on {q0['question_id']} ({q0['topic']}) yet lost significant marks—review common misconceptions in class."
        )
    if students_requiring_checkins > 0:
        suggestions.append(
            f"{students_requiring_checkins} students are flagged for supportive check-ins based on marks and diagnostic evidence."
        )

    return {
        "has_data": True,
        "hod_anonymized": hod_anonymized,
        "selected_exam": {
            "id": target_exam.id,
            "exam_name": target_exam.exam_name,
            "subject": target_exam.subject,
            "class_name": target_exam.class_name,
            "exam_date": target_exam.exam_date,
            "is_synthetic_demo": target_exam.is_synthetic_demo,
            "max_marks": exam_max_marks,
        },
        "available_filters": {
            "classes": sorted({e.class_name for e in exams}),
            "subjects": sorted({e.subject for e in exams}),
            "units": all_units,
            "topics": all_topics,
            "exams": [
                {"id": e.id, "label": f"{e.exam_name} · {e.subject} ({e.class_name})"}
                for e in exams
            ],
        },
        "metrics": {
            "total_students": total_students,
            "average_marks": average_marks,
            "max_marks": exam_max_marks,
            "average_percentage": average_pct,
            "class_pass_percentage": class_pass_pct,
            "most_difficult_unit": most_difficult_unit,
            "students_requiring_checkins": students_requiring_checkins,
            "recovery_completion_rate": recovery_completion_rate,
            "total_recovery_plans": total_plans,
        },
        "charts": {
            "unit_wise_average_marks": unit_wise_average_marks,
            "marks_lost_by_unit": marks_lost_by_unit,
            "question_wise_difficulty": question_wise_difficulty,
            "suspected_gap_distribution": suspected_gap_distribution,
            "student_recovery_progress": student_recovery_progress,
            "topic_heatmap": topic_heatmap,
        },
        "actionable_suggestions": suggestions,
    }


def get_student_monitoring_table(
    db: Session,
    exam_id: Optional[int] = None,
    class_name: Optional[str] = None,
    subject: Optional[str] = None,
    unit: Optional[str] = None,
    topic: Optional[str] = None,
    hod_anonymized: bool = False,
) -> dict[str, Any]:
    target_exam = _select_target_exam(db, exam_id=exam_id, class_name=class_name, subject=subject)
    if not target_exam:
        return {"rows": [], "hod_anonymized": hod_anonymized}

    all_questions = db.query(Question).filter(Question.exam_id == target_exam.id).all()
    q_ids = [q.id for q in all_questions]
    if not q_ids:
        return {"rows": [], "hod_anonymized": hod_anonymized}

    all_marks = db.query(Marks).filter(Marks.question_id.in_(q_ids)).all()
    not_attempted_pairs = {
        (r.student_id, r.question_id)
        for r in db.query(Reflection)
        .filter(Reflection.question_id.in_(q_ids), Reflection.reflection_type == "Not attempted (Choice)")
        .all()
    }
    student_ids = sorted({m.student_id for m in all_marks})
    students = {s.id: s for s in db.query(Student).filter(Student.id.in_(student_ids)).all()}

    stu_got = defaultdict(float)
    stu_max = defaultdict(float)
    for m in all_marks:
        if (m.student_id, m.question_id) in not_attempted_pairs:
            continue
        stu_got[m.student_id] += m.marks_obtained
        stu_max[m.student_id] += m.max_marks

    rows = []
    for idx, sid in enumerate(student_ids, start=1):
        stu = students[sid]
        total_got = round(stu_got[sid], 1)
        total_max = round(stu_max[sid], 1)
        pct = round((total_got / total_max) * 100.0, 1) if total_max > 0 else 0.0

        diags_q = db.query(Diagnostic).filter(Diagnostic.student_id == sid, Diagnostic.exam_id == target_exam.id)
        if unit and unit != "All":
            diags_q = diags_q.filter(Diagnostic.unit == unit)
        if topic and topic != "All":
            diags_q = diags_q.filter(Diagnostic.topic == topic)
        diags = diags_q.order_by(Diagnostic.marks_lost.desc()).all()

        if (unit and unit != "All") or (topic and topic != "All"):
            if not diags:
                continue

        weakest_topic = diags[0].topic if diags else "None flagged"
        suspected_cause = diags[0].suspected_cause if diags else "No significant gap detected"

        plans = db.query(RecoveryPlan).filter(RecoveryPlan.student_id == sid).all()
        rec_quizzes = (
            db.query(Quiz)
            .filter(Quiz.student_id == sid, Quiz.quiz_type == "recovery")
            .all()
        )
        latest_rec_attempt = None
        for rq in rec_quizzes:
            for att in rq.attempts:
                if not latest_rec_attempt or att.completed_at > latest_rec_attempt.completed_at:
                    latest_rec_attempt = att

        if latest_rec_attempt and latest_rec_attempt.total_marks > 0:
            rec_pct = round((latest_rec_attempt.score / latest_rec_attempt.total_marks) * 100.0, 1)
            latest_progress = f"Recovery test: {latest_rec_attempt.score}/{latest_rec_attempt.total_marks} ({rec_pct:.0f}%)"
        elif plans:
            done_tasks = sum(sum(1 for t in p.tasks if t.is_completed) for p in plans)
            total_tasks = sum(len(p.tasks) for p in plans)
            latest_progress = f"{done_tasks}/{total_tasks} recovery tasks done"
        else:
            latest_progress = "Awaiting plan start"

        if any(d.status == "resolved" for d in diags) or (latest_rec_attempt and latest_rec_attempt.score / max(1, latest_rec_attempt.total_marks) >= 0.8):
            recovery_status = "Recovered"
        elif plans:
            recovery_status = "In recovery"
        elif pct < 55.0 or any(d.confidence_level == "Strong evidence" for d in diags):
            recovery_status = "Needs check-in"
        else:
            recovery_status = "On track"

        rows.append(
            {
                "student_id": f"ANON-{idx:03d}" if hod_anonymized else stu.student_id,
                "student_name": f"Learner #{idx:03d} (Anonymized)" if hod_anonymized else stu.name,
                "total_marks": total_got,
                "max_marks": total_max,
                "percentage": pct,
                "weakest_topic": weakest_topic,
                "suspected_cause": suspected_cause,
                "recovery_status": recovery_status,
                "latest_progress": latest_progress,
            }
        )

    rows.sort(key=lambda r: r["percentage"])
    return {"rows": rows, "hod_anonymized": hod_anonymized}
