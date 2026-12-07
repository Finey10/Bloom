import json
from io import BytesIO
from pathlib import Path
import pandas as pd
from sqlalchemy.orm import Session

from app.models.models import (
    Diagnostic,
    Exam,
    Faculty,
    Marks,
    Question,
    Quiz,
    QuizAttempt,
    RecoveryPlan,
    RecoveryTask,
    Reflection,
    Student,
)
from app.services.diagnostic_engine import run_diagnostics_for_exam
from app.services.excel_service import parse_and_import_excel


SYNTHETIC_STUDENTS = [
    ("S001", "Aarav Sharma"),
    ("S002", "Diya Nair"),
    ("S003", "Rohan Kulkarni"),
    ("S004", "Meera Iyer"),
    ("S005", "Kabir Verma"),
    ("S006", "Ananya Reddy"),
    ("S007", "Vikram Joshi"),
    ("S008", "Sneha Patil"),
    ("S009", "Aditya Menon"),
    ("S010", "Priya Deshmukh"),
    ("S011", "Siddharth Rao"),
    ("S012", "Neha Gupta"),
    ("S013", "Karthik Hegde"),
    ("S014", "Ishita Bhat"),
    ("S015", "Arjun Shetty"),
    ("S016", "Tanvi Kulkarni"),
    ("S017", "Nikhil Jain"),
    ("S018", "Pooja Krishnan"),
]

# 8 questions across 4 units, total = 50 marks
# Unit 3 is designed to account for ~44% of class-wide marks lost (realistic outlier)
SYNTHETIC_QUESTIONS = [
    ("Q1", "Explain Process States and PCB transitions in a multi-programmed OS.", "Unit 1", "Process Scheduling", 6),
    ("Q2", "Compare SJF and Round Robin CPU scheduling with turnaround time.", "Unit 1", "CPU Scheduling Algorithms", 6),
    ("Q3", "Explain demand paging, page fault handling, and TLB hit ratio.", "Unit 2", "Virtual Memory & Paging", 6),
    ("Q4", "Trace FIFO vs LRU page replacement on a given reference string.", "Unit 2", "Page Replacement Policies", 6),
    ("Q5", "Analyze deadlock prevention strategies by breaking Coffman conditions.", "Unit 3", "Deadlock Prevention", 8),
    ("Q6", "Solve the Producer-Consumer bounded-buffer problem using semaphores.", "Unit 3", "Semaphores & Synchronization", 8),
    ("Q7", "Calculate total head movement for SSTF and SCAN disk scheduling.", "Unit 4", "Disk Scheduling", 5),
    ("Q8", "Compare contiguous, linked, and indexed file allocation methods.", "Unit 4", "File Allocation Methods", 5),
]

# Marks matrix: 18 students x 8 questions (varied realistic performance patterns)
SYNTHETIC_MARKS_MATRIX = {
    "S001": [6, 5, 3, 4, 2, 2, 2, 2],  # 26/50 — Strong U1, missed U2 classes, misconception+gap U3, timed out U4
    "S002": [6, 6, 5, 5, 3, 3, 4, 4],  # 36/50 — Only Unit 3 dipped
    "S003": [4, 3, 2, 3, 1, 2, 3, 2],  # 20/50 — Needs check-in across multiple units
    "S004": [6, 5, 6, 5, 4, 5, 5, 4],  # 40/50 — High performer
    "S005": [5, 4, 4, 3, 2, 1, 2, 3],  # 24/50 — Unit 3 + time management U4
    "S006": [5, 5, 4, 4, 3, 2, 4, 4],  # 31/50 — Unit 3 gap
    "S007": [3, 4, 2, 2, 1, 1, 2, 2],  # 17/50 — Needs check-in, low attendance U2 & U3
    "S008": [6, 5, 5, 4, 3, 4, 4, 4],  # 35/50 — Solid except Q5
    "S009": [4, 4, 3, 4, 2, 2, 3, 3],  # 25/50 — Unit 3 & U2 dip
    "S010": [5, 6, 5, 5, 6, 5, 5, 4],  # 41/50 — Top performer
    "S011": [4, 3, 3, 2, 2, 1, 2, 2],  # 19/50 — Needs check-in
    "S012": [5, 5, 4, 4, 2, 3, 4, 3],  # 30/50 — Unit 3 gap
    "S013": [6, 4, 5, 4, 3, 2, 3, 4],  # 31/50 — Unit 3 gap
    "S014": [5, 5, 3, 3, 2, 3, 4, 4],  # 29/50 — Unit 2/3 dip
    "S015": [4, 4, 4, 3, 2, 2, 2, 2],  # 23/50 — Unit 3 & pacing
    "S016": [6, 5, 5, 5, 5, 4, 4, 5],  # 39/50 — High performer
    "S017": [4, 5, 3, 4, 2, 2, 3, 3],  # 26/50 — Unit 3 gap
    "S018": [5, 4, 4, 4, 3, 2, 4, 3],  # 29/50 — Unit 3 gap
}

SYNTHETIC_REFLECTIONS = {
    "S001": {
        "Q1": ("Confident", "Clear on PCB layout"),
        "Q2": ("Confident", None),
        "Q3": ("Unsure", "Missed two lectures on TLB"),
        "Q4": ("Confident", None),
        "Q5": ("Confident", "Thought breaking hold-and-wait always needs preemption"),
        "Q6": ("Unsure", "Confused wait/signal semaphore ordering"),
        "Q7": ("Ran out of time", "Spent too long on Q5/Q6"),
        "Q8": ("Ran out of time", "Only wrote bullet points"),
    },
    "S002": {
        "Q5": ("Confident", None),
        "Q6": ("Unsure", None),
    },
    "S003": {
        "Q3": ("Could not recall the concept", None),
        "Q5": ("Unsure", None),
        "Q6": ("Unsure", None),
        "Q7": ("Ran out of time", None),
    },
    "S005": {
        "Q5": ("Confident", None),
        "Q6": ("Could not recall the concept", None),
        "Q7": ("Ran out of time", None),
    },
    "S006": {
        "Q5": ("Unsure", None),
        "Q6": ("Unsure", None),
    },
    "S007": {
        "Q3": ("Could not recall the concept", None),
        "Q5": ("Unsure", None),
        "Q6": ("Unsure", None),
        "Q8": ("Ran out of time", None),
    },
    "S009": {
        "Q3": ("Unsure", None),
        "Q5": ("Confident", None),
        "Q6": ("Unsure", None),
    },
    "S011": {
        "Q4": ("Could not recall the concept", None),
        "Q5": ("Unsure", None),
        "Q6": ("Could not recall the concept", None),
        "Q7": ("Ran out of time", None),
    },
    "S012": {
        "Q5": ("Confident", None),
        "Q6": ("Unsure", None),
    },
    "S013": {
        "Q5": ("Confident", None),
        "Q6": ("Unsure", None),
        "Q7": ("Ran out of time", None),
    },
    "S014": {
        "Q3": ("Unsure", None),
        "Q4": ("Unsure", None),
        "Q5": ("Confident", None),
    },
    "S015": {
        "Q5": ("Unsure", None),
        "Q6": ("Unsure", None),
        "Q7": ("Ran out of time", None),
        "Q8": ("Ran out of time", None),
    },
    "S017": {
        "Q5": ("Confident", None),
        "Q6": ("Unsure", None),
    },
    "S018": {
        "Q5": ("Unsure", None),
        "Q6": ("Could not recall the concept", None),
    },
}


def build_sample_workbook_bytes() -> bytes:
    marks_records = []
    for sid, name in SYNTHETIC_STUDENTS:
        scores = SYNTHETIC_MARKS_MATRIX[sid]
        for idx, (qid, qtext, unit, topic, max_m) in enumerate(SYNTHETIC_QUESTIONS):
            marks_records.append(
                {
                    "student_id": sid,
                    "student_name": name,
                    "class_name": "CSE-5A (Synthetic Demo)",
                    "exam_name": "CIE-1 (Synthetic Demo)",
                    "subject": "Operating Systems",
                    "exam_date": "2026-11-18",
                    "question_id": qid,
                    "question_text": qtext,
                    "unit": unit,
                    "topic": topic,
                    "max_marks": max_m,
                    "marks_obtained": scores[idx],
                }
            )

    buf = BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        pd.DataFrame(marks_records).to_excel(writer, sheet_name="Marks", index=False)
    buf.seek(0)
    return buf.getvalue()


def ensure_sample_excel_file_exists() -> Path:
    sample_path = Path(__file__).resolve().parents[3] / "sample_data" / "demo_marks.xlsx"
    sample_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        sample_path.write_bytes(build_sample_workbook_bytes())
    except PermissionError:
        # File may be open in Excel during a demo; keep existing file without crashing startup/reset
        pass
    return sample_path


def seed_demo_data(db: Session, reset: bool = False) -> dict:
    if reset:
        db.query(QuizAttempt).delete()
        db.query(Quiz).delete()
        db.query(RecoveryTask).delete()
        db.query(RecoveryPlan).delete()
        db.query(Diagnostic).delete()
        db.query(Reflection).delete()
        db.query(Marks).delete()
        db.query(Question).delete()
        db.query(Exam).delete()
        db.query(Student).delete()
        db.query(Faculty).delete()
        db.commit()

    # Check if already seeded
    if not reset and db.query(Exam).count() > 0:
        return {"seeded": False, "message": "Database already populated."}

    ensure_sample_excel_file_exists()

    if db.query(Faculty).count() == 0:
        db.add(Faculty(name="Dr. Ananya Rao", department="Computer Science & Engineering"))
        db.commit()

    workbook_bytes = build_sample_workbook_bytes()
    upload_result = parse_and_import_excel(
        file_bytes=workbook_bytes,
        filename="demo_marks.xlsx",
        db=db,
        default_subject="Operating Systems",
        is_synthetic_demo=True,
    )

    exam_id = upload_result["exam_ids"][0]
    questions = {
        q.question_id: q for q in db.query(Question).filter(Question.exam_id == exam_id).all()
    }
    students = {s.student_id: s for s in db.query(Student).all()}

    for sid, q_map in SYNTHETIC_REFLECTIONS.items():
        stu = students.get(sid)
        if not stu:
            continue
        for qid, (rtype, comment) in q_map.items():
            q_obj = questions.get(qid)
            if not q_obj:
                continue
            existing = (
                db.query(Reflection)
                .filter(Reflection.student_id == stu.id, Reflection.question_id == q_obj.id)
                .first()
            )
            if not existing:
                db.add(
                    Reflection(
                        student_id=stu.id,
                        question_id=q_obj.id,
                        reflection_type=rtype,
                        optional_comment=comment,
                    )
                )
    db.commit()

    diag_count = run_diagnostics_for_exam(db, exam_id)
    return {
        "seeded": True,
        "exam_id": exam_id,
        "students": upload_result["students_count"],
        "diagnostics_generated": diag_count,
    }


IAT2_CHOICE_RULE = {
    "questions_per_unit": 2,
    "allowed_combinations": [["a", "c"], ["a", "d"], ["b", "c"], ["b", "d"], ["c", "d"]],
    "instruction": (
        "For each of Unit II and III, answer any TWO sub-questions by selecting ONE combination: "
        "i) (a) & (c), ii) (a) & (d), iii) (b) & (c), iv) (b) & (d), v) (c) & (d)."
    ),
}

IAT2_QUESTIONS = [
    ("1a", "Compare IaaS, PaaS, and SaaS cloud service models with real deployment examples.", "Unit II", "Cloud Service Models", "L2", 10),
    ("1b", "Distinguish between public, private, hybrid, and community cloud infrastructures.", "Unit II", "Cloud Deployment Models", "L2", 10),
    ("1c", "Analyze Type-1 vs Type-2 virtualization hypervisors for multi-tenant isolation.", "Unit II", "Virtualization & Hypervisors", "L4", 10),
    ("1d", "Analyze cloud security controls and resource management techniques under burst loads.", "Unit II", "Cloud Security & Resource Management", "L4", 10),
    ("2a", "Explain Google Cloud Compute Engine, GKE, and Cloud Run selection criteria.", "Unit III", "GCP Compute Platforms", "L2", 10),
    ("2b", "Describe GCP Cloud Storage classes, VPC subnets, and Cloud Load Balancing.", "Unit III", "GCP Storage & Networking", "L2", 10),
    ("2c", "Analyze instance group autoscaling, quotas, and resource hierarchy in GCP.", "Unit III", "GCP Resource Management & Autoscaling", "L4", 10),
    ("2d", "Analyze a fault-tolerant multi-region architecture using GCP managed services.", "Unit III", "Cloud-Native GCP Architecture", "L4", 10),
]


def seed_iat_pattern_exam(db: Session) -> dict:
    """Seeds PESCE IAT-2 Cloud Computing Platform (P24CS5043) with combination-choice rules."""
    if db.query(Student).count() == 0:
        seed_demo_data(db, reset=False)

    exam_name = "IAT-2 (Choice-Pattern Demo)"
    subject = "Cloud Computing Platform (P24CS5043)"
    class_name = "CSE-5A (Synthetic Demo)"

    existing = (
        db.query(Exam)
        .filter(Exam.exam_name == exam_name, Exam.subject == subject, Exam.class_name == class_name)
        .first()
    )
    if existing:
        return {"exam_id": existing.id, "already_exists": True}

    exam = Exam(
        exam_name=exam_name,
        subject=subject,
        class_name=class_name,
        exam_date="2026-11-25",
        is_synthetic_demo=True,
        choice_rule_json=json.dumps(IAT2_CHOICE_RULE),
    )
    db.add(exam)
    db.flush()

    q_map: dict[str, Question] = {}
    for qid, qtext, unit, topic, bl, max_m in IAT2_QUESTIONS:
        q = Question(
            exam_id=exam.id,
            question_id=qid,
            question_text=qtext,
            unit=unit,
            topic=topic,
            bloom_level=bl,
            max_marks=max_m,
        )
        db.add(q)
        db.flush()
        q_map[qid] = q

    students = db.query(Student).order_by(Student.student_id).all()
    combos = [["a", "c"], ["a", "d"], ["b", "c"], ["b", "d"], ["c", "d"]]

    for idx, stu in enumerate(students):
        u2_choice = combos[idx % len(combos)] if idx > 0 else ["a", "c"]
        u3_choice = combos[(idx + 1) % len(combos)] if idx > 0 else ["b", "d"]
        chosen_qids = {f"1{c}" for c in u2_choice} | {f"2{c}" for c in u3_choice}

        for qid, q_obj in q_map.items():
            if qid not in chosen_qids:
                db.add(Marks(student_id=stu.id, question_id=q_obj.id, marks_obtained=0, max_marks=10))
                db.add(
                    Reflection(
                        student_id=stu.id,
                        question_id=q_obj.id,
                        reflection_type="Not attempted (Choice)",
                    )
                )
            else:
                # Realistic marks: L4 questions (c/d) tend to score lower (~4-6/10) than L2 (a/b ~7-9/10)
                is_l4 = q_obj.bloom_level == "L4"
                if stu.student_id == "S001":
                    score_val = 8 if qid == "1a" else 4 if qid == "1c" else 7 if qid == "2b" else 3
                    refl_val = (
                        "Confident"
                        if qid in ("1a", "1c")
                        else "Unsure" if qid == "2b" else "Ran out of time"
                    )
                else:
                    score_val = (4 + (idx % 4)) if is_l4 else (6 + (idx % 4))
                    refl_val = "Confident" if (is_l4 and score_val <= 5) else ("Unsure" if score_val <= 6 else "Confident")
                db.add(Marks(student_id=stu.id, question_id=q_obj.id, marks_obtained=score_val, max_marks=10))
                db.add(Reflection(student_id=stu.id, question_id=q_obj.id, reflection_type=refl_val))

    db.commit()
    diag_count = run_diagnostics_for_exam(db, exam.id)
    return {
        "exam_id": exam.id,
        "already_exists": False,
        "students": len(students),
        "diagnostics_generated": diag_count,
    }
