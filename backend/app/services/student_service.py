import json
from collections import defaultdict
from typing import Any, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import (
    Diagnostic,
    Exam,
    Marks,
    Question,
    Quiz,
    QuizAttempt,
    RecoveryPlan,
    Reflection,
    Student,
)
from app.services.diagnostic_engine import run_diagnostics_for_student_exam
from app.services.recovery_service import serialize_recovery_plan


def get_student_dashboard_data(
    db: Session,
    student_id_str: str,
    exam_id: Optional[int] = None,
) -> dict[str, Any]:
    student = db.query(Student).filter(Student.student_id == student_id_str).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id_str}' not found.")

    # Find exams this student has marks in
    student_marks = db.query(Marks).filter(Marks.student_id == student.id).all()
    if not student_marks:
        return {
            "student": {
                "id": student.id,
                "student_id": student.student_id,
                "name": student.name,
                "class_name": student.class_name,
            },
            "has_data": False,
            "available_exams": [],
            "selected_exam": None,
            "performance": None,
            "unit_performance": [],
            "questions": [],
            "diagnostics": [],
            "recovery_plans": [],
            "assessments": [],
            "progress_comparisons": [],
        }

    q_ids = [m.question_id for m in student_marks]
    questions_all = db.query(Question).filter(Question.id.in_(q_ids)).all()
    exam_ids = sorted({q.exam_id for q in questions_all})
    exams = (
        db.query(Exam)
        .filter(Exam.id.in_(exam_ids))
        .order_by(Exam.created_at.desc())
        .all()
    )
    target_exam = next((e for e in exams if e.id == exam_id), exams[0])

    exam_questions = (
        db.query(Question)
        .filter(Question.exam_id == target_exam.id)
        .order_by(Question.id)
        .all()
    )
    eq_ids = [q.id for q in exam_questions]
    marks_by_qid = {
        m.question_id: m
        for m in db.query(Marks)
        .filter(Marks.student_id == student.id, Marks.question_id.in_(eq_ids))
        .all()
    }
    refl_by_qid = {
        r.question_id: r
        for r in db.query(Reflection)
        .filter(Reflection.student_id == student.id, Reflection.question_id.in_(eq_ids))
        .all()
    }

    # Class average for this exam (exclude unattempted optional sub-questions)
    all_exam_marks = db.query(Marks).filter(Marks.question_id.in_(eq_ids)).all()
    all_not_attempted = {
        (r.student_id, r.question_id)
        for r in db.query(Reflection)
        .filter(
            Reflection.question_id.in_(eq_ids),
            Reflection.reflection_type == "Not attempted (Choice)",
        )
        .all()
    }
    class_stu_totals = defaultdict(float)
    class_stu_max = defaultdict(float)
    for m in all_exam_marks:
        if (m.student_id, m.question_id) in all_not_attempted:
            continue
        class_stu_totals[m.student_id] += m.marks_obtained
        class_stu_max[m.student_id] += m.max_marks
    class_pcts = [
        (class_stu_totals[sid] / class_stu_max[sid]) * 100.0
        for sid in class_stu_totals
        if class_stu_max[sid] > 0
    ]
    class_average_pct = round(sum(class_pcts) / len(class_pcts), 1) if class_pcts else 0.0

    # Student performance (only count attempted questions when choice rules exclude sub-questions)
    attempted_questions = [
        q
        for q in exam_questions
        if q.id in marks_by_qid
        and not (refl_by_qid.get(q.id) and refl_by_qid[q.id].reflection_type == "Not attempted (Choice)")
    ]
    total_got = round(sum(marks_by_qid[q.id].marks_obtained for q in attempted_questions), 1)
    total_max = round(sum(marks_by_qid[q.id].max_marks for q in attempted_questions), 1)
    marks_lost = round(total_max - total_got, 1)
    score_pct = round((total_got / total_max) * 100.0, 1) if total_max > 0 else 0.0

    unit_got = defaultdict(float)
    unit_max = defaultdict(float)
    question_rows = []
    for q in exam_questions:
        m = marks_by_qid.get(q.id)
        if not m:
            continue
        r = refl_by_qid.get(q.id)
        is_not_attempted = bool(r and r.reflection_type == "Not attempted (Choice)")
        if not is_not_attempted:
            unit_got[q.unit] += m.marks_obtained
            unit_max[q.unit] += m.max_marks
        q_pct = round((m.marks_obtained / m.max_marks) * 100.0, 1) if m.max_marks > 0 else 0.0
        question_rows.append(
            {
                "question_db_id": q.id,
                "question_id": q.question_id,
                "question_text": q.question_text,
                "unit": q.unit,
                "topic": q.topic,
                "bloom_level": q.bloom_level,
                "marks_obtained": m.marks_obtained,
                "max_marks": m.max_marks,
                "marks_lost": 0.0 if is_not_attempted else round(m.max_marks - m.marks_obtained, 1),
                "percentage": q_pct,
                "reflection_type": r.reflection_type if r else None,
                "optional_comment": r.optional_comment if r else None,
            }
        )

    unit_performance = []
    for u in sorted(unit_max.keys()):
        got_u = round(unit_got[u], 1)
        max_u = round(unit_max[u], 1)
        lost_u = round(max_u - got_u, 1)
        pct_u = round((got_u / max_u) * 100.0, 1) if max_u > 0 else 0.0
        unit_performance.append(
            {
                "unit": u,
                "marks_obtained": got_u,
                "max_marks": max_u,
                "marks_lost": lost_u,
                "percentage": pct_u,
            }
        )

    # Diagnostics for this exam
    diagnostics = (
        db.query(Diagnostic)
        .filter(Diagnostic.student_id == student.id, Diagnostic.exam_id == target_exam.id)
        .order_by(Diagnostic.marks_lost.desc())
        .all()
    )
    if not diagnostics and question_rows:
        diagnostics = run_diagnostics_for_student_exam(db, student, target_exam)
        db.commit()

    serialized_diagnostics = [
        {
            "id": d.id,
            "exam_id": d.exam_id,
            "unit": d.unit,
            "topic": d.topic,
            "suspected_cause": d.suspected_cause,
            "evidence": d.evidence,
            "reflection_evidence": d.reflection_evidence,
            "class_evidence": d.class_evidence,
            "confidence_level": d.confidence_level,
            "marks_lost": d.marks_lost,
            "recommended_action": d.recommended_action,
            "status": d.status,
            "created_at": d.created_at,
        }
        for d in diagnostics
    ]

    # Recovery plans
    plans = (
        db.query(RecoveryPlan)
        .filter(RecoveryPlan.student_id == student.id)
        .order_by(RecoveryPlan.created_at.desc())
        .all()
    )
    serialized_plans = [serialize_recovery_plan(p) for p in plans]
    total_tasks = sum(p["total_tasks"] for p in serialized_plans)
    completed_tasks = sum(p["completed_tasks"] for p in serialized_plans)

    # Assessments & initial vs recovery comparisons
    quizzes = (
        db.query(Quiz)
        .filter(Quiz.student_id == student.id)
        .order_by(Quiz.created_at.desc())
        .all()
    )
    assessments = []
    diag_best_by_topic: dict[str, dict[str, Any]] = {}
    rec_best_by_topic: dict[str, dict[str, Any]] = {}

    for qz in quizzes:
        latest_att = (
            db.query(QuizAttempt)
            .filter(QuizAttempt.quiz_id == qz.id)
            .order_by(QuizAttempt.completed_at.desc())
            .first()
        )
        pct = (
            round((latest_att.score / latest_att.total_marks) * 100.0, 1)
            if latest_att and latest_att.total_marks > 0
            else None
        )
        assessments.append(
            {
                "quiz_id": qz.id,
                "topic": qz.topic,
                "quiz_type": qz.quiz_type,
                "source": qz.source,
                "status": "completed" if latest_att else "pending",
                "score": latest_att.score if latest_att else None,
                "total_marks": latest_att.total_marks if latest_att else len(json.loads(qz.questions_json)),
                "percentage": pct,
                "completed_at": latest_att.completed_at if latest_att else None,
            }
        )
        if latest_att and pct is not None:
            entry = {
                "score": latest_att.score,
                "total": latest_att.total_marks,
                "percentage": pct,
                "completed_at": latest_att.completed_at,
            }
            if qz.quiz_type == "diagnostic" and qz.topic not in diag_best_by_topic:
                diag_best_by_topic[qz.topic] = entry
            elif qz.quiz_type == "recovery" and qz.topic not in rec_best_by_topic:
                rec_best_by_topic[qz.topic] = entry

    all_tested_topics = sorted(set(diag_best_by_topic.keys()) | set(rec_best_by_topic.keys()))
    progress_comparisons = []
    for t in all_tested_topics:
        d_res = diag_best_by_topic.get(t)
        r_res = rec_best_by_topic.get(t)
        imp = (
            round(r_res["percentage"] - d_res["percentage"], 1)
            if d_res and r_res
            else None
        )
        progress_comparisons.append(
            {
                "topic": t,
                "initial_score": d_res["score"] if d_res else None,
                "initial_total": d_res["total"] if d_res else None,
                "initial_percentage": d_res["percentage"] if d_res else None,
                "recovery_score": r_res["score"] if r_res else None,
                "recovery_total": r_res["total"] if r_res else None,
                "recovery_percentage": r_res["percentage"] if r_res else None,
                "improvement_pp": imp,
            }
        )

    latest_improvement = next(
        (c["improvement_pp"] for c in progress_comparisons if c["improvement_pp"] is not None),
        None,
    )

    try:
        choice_rule = json.loads(target_exam.choice_rule_json) if target_exam.choice_rule_json else None
    except Exception:
        choice_rule = None

    return {
        "student": {
            "id": student.id,
            "student_id": student.student_id,
            "name": student.name,
            "class_name": student.class_name,
        },
        "has_data": True,
        "available_exams": [
            {
                "id": e.id,
                "exam_name": e.exam_name,
                "subject": e.subject,
                "class_name": e.class_name,
                "is_synthetic_demo": e.is_synthetic_demo,
            }
            for e in exams
        ],
        "selected_exam": {
            "id": target_exam.id,
            "exam_name": target_exam.exam_name,
            "subject": target_exam.subject,
            "class_name": target_exam.class_name,
            "exam_date": target_exam.exam_date,
            "is_synthetic_demo": target_exam.is_synthetic_demo,
            "choice_rule": choice_rule,
        },
        "performance": {
            "total_obtained": total_got,
            "total_max": total_max,
            "marks_lost": marks_lost,
            "percentage": score_pct,
            "class_average_percentage": class_average_pct,
            "topics_requiring_attention": sum(1 for d in diagnostics if d.status != "resolved"),
            "completed_recovery_tasks": completed_tasks,
            "total_recovery_tasks": total_tasks,
            "latest_improvement_pp": latest_improvement,
            "reflections_completed": sum(1 for q in question_rows if q["reflection_type"] is not None),
            "total_questions": len(question_rows),
        },
        "unit_performance": unit_performance,
        "questions": question_rows,
        "diagnostics": serialized_diagnostics,
        "recovery_plans": serialized_plans,
        "assessments": assessments,
        "progress_comparisons": progress_comparisons,
    }


def save_student_reflections(
    db: Session,
    student_id_str: str,
    reflections_input: list[dict[str, Any]],
    exam_id: Optional[int] = None,
) -> dict[str, Any]:
    student = db.query(Student).filter(Student.student_id == student_id_str).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id_str}' not found.")

    affected_exam_ids: set[int] = set()
    question_objs: dict[int, Question] = {}
    for item in reflections_input:
        q = db.query(Question).filter(Question.id == item["question_id"]).first()
        if not q:
            raise HTTPException(status_code=404, detail=f"Question {item['question_id']} not found.")
        question_objs[q.id] = q
        affected_exam_ids.add(q.exam_id)

    # Validate combination choice rules (e.g., PESCE IAT-2: answer exactly 2 sub-questions per unit
    # matching (a)&(c), (a)&(d), (b)&(c), (b)&(d), or (c)&(d))
    submitted_map = {item["question_id"]: item["reflection_type"] for item in reflections_input}
    for eid in affected_exam_ids:
        ex = db.query(Exam).filter(Exam.id == eid).first()
        if not ex or not ex.choice_rule_json:
            continue
        try:
            rule = json.loads(ex.choice_rule_json)
        except Exception:
            continue
        allowed_combos = [sorted(c) for c in rule.get("allowed_combinations", [])]
        req_count = int(rule.get("questions_per_unit", 2))
        if not allowed_combos:
            continue

        ex_questions = db.query(Question).filter(Question.exam_id == eid).all()
        existing_refls = {
            r.question_id: r.reflection_type
            for r in db.query(Reflection)
            .filter(Reflection.student_id == student.id, Reflection.question_id.in_([q.id for q in ex_questions]))
            .all()
        }
        units_questions: dict[str, list[Question]] = defaultdict(list)
        for q in ex_questions:
            units_questions[q.unit].append(q)

        for unit_name, u_qs in units_questions.items():
            # Only validate units touched by this submission
            if not any(q.id in submitted_map for q in u_qs):
                continue
            attempted_letters: list[str] = []
            for q in u_qs:
                rtype = submitted_map.get(q.id, existing_refls.get(q.id))
                if rtype and rtype != "Not attempted (Choice)":
                    letter = "".join(ch for ch in q.question_id.lower() if ch.isalpha())
                    attempted_letters.append(letter[-1] if letter else q.question_id.lower())
            if len(attempted_letters) != req_count or sorted(attempted_letters) not in allowed_combos:
                combo_labels = ", ".join(f"({c[0]}) & ({c[1]})" for c in allowed_combos)
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Invalid question combination in {unit_name}: selected {attempted_letters or 'none'}. "
                        f"Per exam rules, select exactly {req_count} sub-questions matching one of: {combo_labels}."
                    ),
                )

    for item in reflections_input:
        q = question_objs[item["question_id"]]
        existing = (
            db.query(Reflection)
            .filter(Reflection.student_id == student.id, Reflection.question_id == q.id)
            .first()
        )
        if existing:
            existing.reflection_type = item["reflection_type"]
            existing.optional_comment = item.get("optional_comment")
        else:
            db.add(
                Reflection(
                    student_id=student.id,
                    question_id=q.id,
                    reflection_type=item["reflection_type"],
                    optional_comment=item.get("optional_comment"),
                )
            )
    db.commit()

    if exam_id:
        affected_exam_ids.add(exam_id)

    updated_diags = []
    for eid in affected_exam_ids:
        ex = db.query(Exam).filter(Exam.id == eid).first()
        if ex:
            diags = run_diagnostics_for_student_exam(db, student, ex)
            updated_diags.extend(diags)
    db.commit()

    return {
        "message": "Reflections saved and diagnostics updated.",
        "reflections_saved": len(reflections_input),
        "diagnostics_count": len(updated_diags),
    }
