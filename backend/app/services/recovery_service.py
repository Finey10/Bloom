import json
from typing import Any, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import Diagnostic, Exam, Question, Quiz, QuizAttempt, RecoveryPlan, RecoveryTask, Student
from app.services.ai_service import generate_recovery_plan_with_gemini


TOPIC_PLAN_TEMPLATES: dict[str, dict[str, Any]] = {
    "Deadlock Prevention": {
        "title": "4-Day Deadlock Prevention Recovery Plan",
        "description": "Rebuild clarity on Coffman conditions, prevention trade-offs, and resource-ordering proofs.",
        "recommended_resources": [
            "OS Textbook Ch. 8: Deadlock Characterization & Prevention",
            "Annotated Worked Sheet: Breaking Hold-and-Wait vs Circular Wait",
            "5-Problem Practice Set on Resource Allocation Graphs",
        ],
        "tasks": [
            (1, "Revise the four necessary conditions of deadlock", "Review Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait with a real OS resource example for each.", "30 mins"),
            (2, "Solve five deadlock prevention problems", "Map each strategy (resource ordering, upfront allocation, preemption) to the exact Coffman condition it breaks and note trade-offs.", "40 mins"),
            (3, "Practice application-based and misconception traps", "Compare Deadlock Prevention vs Banker's Algorithm Avoidance and trace wait-for graph cycles on 3 edge cases.", "35 mins"),
            (4, "Complete a timed practice assessment", "Attempt a 5-question timed check without notes and review every explanation carefully.", "25 mins"),
        ],
    },
    "Semaphores & Synchronization": {
        "title": "4-Day Semaphores & Synchronization Plan",
        "description": "Master atomic wait/signal semantics, mutex ordering, and bounded-buffer synchronization.",
        "recommended_resources": [
            "OS Synchronization Notes: Mutex vs Counting Semaphores",
            "Producer-Consumer Semaphore Trace Walkthrough",
            "Readers-Writers Starvation Case Study",
        ],
        "tasks": [
            (1, "Review binary vs counting semaphore mechanics", "Trace wait() and signal() atomicity and verify initial values for mutex, empty, and full semaphores.", "30 mins"),
            (2, "Trace Producer-Consumer deadlock scenarios", "Step through what happens when wait(mutex) is placed before wait(empty) and fix the critical-section ordering.", "35 mins"),
            (3, "Solve 3 classical synchronization variants", "Practice Readers-Writers and Dining Philosophers synchronization patterns focusing on bounded waiting.", "40 mins"),
            (4, "Complete a timed verification check", "Take the 5-question recovery assessment under timed conditions without referring to notes.", "25 mins"),
        ],
    },
    "Virtual Memory & Paging": {
        "title": "4-Day Virtual Memory & Paging Plan",
        "description": "Strengthen page fault handling, TLB Effective Access Time calculations, and thrashing prevention.",
        "recommended_resources": [
            "Lecture Slides: Demand Paging & Page Fault Lifecycle",
            "TLB Effective Access Time (EAT) Formula Sheet",
            "Working-Set Model Summary Notes",
        ],
        "tasks": [
            (1, "Catch up on demand paging & TLB fundamentals", "Review the 6-step page fault handling sequence and logical-to-physical address bit splitting.", "30 mins"),
            (2, "Drill Effective Access Time (EAT) numericals", "Solve 5 EAT problems varying TLB hit ratio, memory speed, and multi-level page tables.", "35 mins"),
            (3, "Analyze dirty bits and thrashing controls", "Explain how Working-Set allocation prevents thrashing and reduces disk write-backs.", "30 mins"),
            (4, "Complete a timed verification check", "Complete the 5-question recovery quiz and verify all numerical derivations.", "25 mins"),
        ],
    },
    "Disk Scheduling": {
        "title": "4-Day Disk Scheduling & Pacing Plan",
        "description": "Build speed and accuracy tracing SSTF, SCAN, C-SCAN, and LOOK cylinder movements under exam time limits.",
        "recommended_resources": [
            "Disk Arm Movement Visual Trace Sheet (SSTF vs SCAN)",
            "5-Minute Timed Cylinder Calculation Drill",
            "Exam Time-Budgeting Checklist for Numericals",
        ],
        "tasks": [
            (1, "Review seek-time mechanics & direction rules", "Contrast SSTF starvation risk with SCAN, C-SCAN, and LOOK boundary reversal rules.", "25 mins"),
            (2, "Trace 4 cylinder queues step-by-step", "Draw head-movement timelines for identical queues under SSTF, SCAN, and LOOK and sum distances.", "35 mins"),
            (3, "Practice 10-minute timed numericals", "Set a strict 4-minute timer per problem to build exam pacing and avoid running out of time.", "30 mins"),
            (4, "Complete a timed verification check", "Attempt the 5-question recovery test to verify speed and calculation accuracy.", "25 mins"),
        ],
    },
    "File Allocation Methods": {
        "title": "4-Day File Allocation Methods Plan",
        "description": "Clarify trade-offs between contiguous, linked, FAT, and multi-level indexed allocation.",
        "recommended_resources": [
            "File System Allocation Comparison Matrix",
            "Unix Inode Block Address Calculation Guide",
        ],
        "tasks": [
            (1, "Build a comparison matrix of allocation methods", "Compare Contiguous, Linked, FAT, and Indexed methods across fragmentation, random access, and growth.", "25 mins"),
            (2, "Solve inode max-file-size calculations", "Calculate block pointer capacity for direct, single, and double indirect index blocks.", "35 mins"),
            (3, "Practice timed conceptual trade-off questions", "Write crisp 3-bullet justifications under 3 minutes per prompt to improve exam pacing.", "30 mins"),
            (4, "Complete a timed verification check", "Take the 5-question recovery assessment and review missed choices.", "25 mins"),
        ],
    },
}


def _build_template_plan(topic: str, suspected_cause: str) -> dict[str, Any]:
    matched = next(
        (v for k, v in TOPIC_PLAN_TEMPLATES.items() if k.lower() == topic.lower()),
        None,
    )
    if matched:
        return {
            "title": matched["title"],
            "description": f"{matched['description']} (Tailored for: {suspected_cause})",
            "recommended_resources": matched["recommended_resources"],
            "tasks": [
                {
                    "day_number": d,
                    "title": t,
                    "description": desc,
                    "estimated_duration": dur,
                }
                for d, t, desc, dur in matched["tasks"]
            ],
        }

    is_time = "time" in suspected_cause.lower()
    return {
        "title": f"4-Day {topic} Recovery Plan",
        "description": f"Structured daily recovery steps for {topic}, addressing {suspected_cause.lower()}.",
        "recommended_resources": [
            f"Unit Summary Notes & Key Formulas for {topic}",
            f"Worked Solution Set: {topic} Common Pitfalls",
            "Timed Practice Checklist",
        ],
        "tasks": [
            {
                "day_number": 1,
                "title": f"Revise core principles of {topic}",
                "description": f"Summarize key definitions, assumptions, and step-by-step mechanisms for {topic} on a single page.",
                "estimated_duration": "30 mins",
            },
            {
                "day_number": 2,
                "title": f"Work through 5 guided {topic} problems",
                "description": f"Solve 5 representative questions on {topic}, checking each intermediate step against model solutions.",
                "estimated_duration": "40 mins",
            },
            {
                "day_number": 3,
                "title": "Practice timed application questions" if is_time else f"Target edge cases in {topic}",
                "description": (
                    f"Complete 3 {topic} problems with a strict 5-minute timer per question to sharpen exam pacing."
                    if is_time
                    else f"Attempt unfamiliar application questions in {topic} and note any tricky assumptions."
                ),
                "estimated_duration": "35 mins",
            },
            {
                "day_number": 4,
                "title": "Complete recovery verification assessment",
                "description": f"Take the 5-question {topic} recovery test without notes to verify measurable progress.",
                "estimated_duration": "25 mins",
            },
        ],
    }


def generate_recovery_plan(
    db: Session,
    student_id_str: str,
    topic: str,
    diagnostic_id: Optional[int] = None,
) -> dict[str, Any]:
    student = db.query(Student).filter(Student.student_id == student_id_str).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id_str}' not found.")

    diag = None
    if diagnostic_id:
        diag = db.query(Diagnostic).filter(Diagnostic.id == diagnostic_id).first()
    if not diag:
        diag = (
            db.query(Diagnostic)
            .filter(Diagnostic.student_id == student.id, Diagnostic.topic == topic)
            .order_by(Diagnostic.created_at.desc())
            .first()
        )

    # Return existing plan for this student & topic if already created (prevents accidental duplicate resets)
    existing_plan = (
        db.query(RecoveryPlan)
        .filter(RecoveryPlan.student_id == student.id, RecoveryPlan.topic == topic)
        .order_by(RecoveryPlan.created_at.desc())
        .first()
    )
    if existing_plan:
        return serialize_recovery_plan(existing_plan)

    subject = "Operating Systems"
    if diag and diag.exam:
        subject = diag.exam.subject
    else:
        q = db.query(Question).filter(Question.topic == topic).first()
        if q and q.exam:
            subject = q.exam.subject

    suspected_cause = diag.suspected_cause if diag else "Targeted topic reinforcement"

    latest_diag_attempt = (
        db.query(QuizAttempt)
        .join(Quiz, QuizAttempt.quiz_id == Quiz.id)
        .filter(
            Quiz.student_id == student.id,
            Quiz.topic == topic,
            Quiz.quiz_type == "diagnostic",
        )
        .order_by(QuizAttempt.completed_at.desc())
        .first()
    )
    score_pct = (
        round((latest_diag_attempt.score / latest_diag_attempt.total_marks) * 100.0, 1)
        if latest_diag_attempt and latest_diag_attempt.total_marks > 0
        else None
    )

    ai_plan = generate_recovery_plan_with_gemini(
        subject=subject,
        topic=topic,
        suspected_cause=suspected_cause,
        quiz_score_pct=score_pct,
    )
    plan_data = ai_plan if ai_plan else _build_template_plan(topic, suspected_cause)

    plan = RecoveryPlan(
        student_id=student.id,
        diagnostic_id=diag.id if diag else None,
        topic=topic,
        title=plan_data["title"],
        description=plan_data["description"],
        recommended_resources=json.dumps(plan_data.get("recommended_resources", [])),
        status="in_progress",
    )
    db.add(plan)
    db.flush()

    for t in plan_data["tasks"]:
        db.add(
            RecoveryTask(
                recovery_plan_id=plan.id,
                title=t["title"],
                description=t["description"],
                day_number=t["day_number"],
                estimated_duration=t.get("estimated_duration", "30 mins"),
                is_completed=False,
            )
        )

    db.commit()
    db.refresh(plan)
    return serialize_recovery_plan(plan)


def serialize_recovery_plan(plan: RecoveryPlan) -> dict[str, Any]:
    tasks = sorted(plan.tasks, key=lambda t: t.day_number)
    completed_count = sum(1 for t in tasks if t.is_completed)
    total_count = len(tasks)
    completion_pct = round((completed_count / total_count) * 100.0, 1) if total_count > 0 else 0.0
    try:
        resources = json.loads(plan.recommended_resources) if plan.recommended_resources else []
    except Exception:
        resources = []

    return {
        "id": plan.id,
        "diagnostic_id": plan.diagnostic_id,
        "topic": plan.topic,
        "title": plan.title,
        "description": plan.description,
        "recommended_resources": resources,
        "status": plan.status,
        "completed_tasks": completed_count,
        "total_tasks": total_count,
        "completion_percentage": completion_pct,
        "created_at": plan.created_at,
        "tasks": [
            {
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "day_number": t.day_number,
                "estimated_duration": t.estimated_duration,
                "is_completed": t.is_completed,
            }
            for t in tasks
        ],
    }


def update_recovery_task(db: Session, task_id: int, is_completed: bool) -> dict[str, Any]:
    task = db.query(RecoveryTask).filter(RecoveryTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail=f"Recovery task {task_id} not found.")

    task.is_completed = is_completed
    db.flush()

    plan = db.query(RecoveryPlan).filter(RecoveryPlan.id == task.recovery_plan_id).first()
    if plan:
        all_done = all(t.is_completed for t in plan.tasks) if plan.tasks else False
        plan.status = "completed" if all_done else "in_progress"

    db.commit()
    db.refresh(plan)
    return {
        "task_id": task.id,
        "is_completed": task.is_completed,
        "plan": serialize_recovery_plan(plan),
    }
