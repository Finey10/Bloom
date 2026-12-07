from io import BytesIO
from typing import Any
import pandas as pd
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import Attendance, Exam, Marks, Question, Student


MANDATORY_MARKS_COLUMNS = [
    "student_id",
    "student_name",
    "class_name",
    "exam_name",
    "question_id",
    "question_text",
    "unit",
    "topic",
    "max_marks",
    "marks_obtained",
]

OPTIONAL_ATTENDANCE_COLUMNS = [
    "student_id",
    "unit",
    "classes_held",
    "classes_attended",
]


def _normalize_col(col: Any) -> str:
    return str(col).strip().lower().replace(" ", "_")


def parse_and_import_excel(
    file_bytes: bytes,
    filename: str,
    db: Session,
    default_subject: str = "Operating Systems",
    is_synthetic_demo: bool = False,
) -> dict[str, Any]:
    if not filename.lower().endswith((".xlsx", ".xls")):
        raise HTTPException(
            status_code=400,
            detail={"errors": ["Unsupported file type. Please upload an .xlsx or .xls workbook."]},
        )

    engine = "openpyxl" if filename.lower().endswith(".xlsx") else None
    try:
        excel_file = pd.ExcelFile(BytesIO(file_bytes), engine=engine)
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail={"errors": [f"Unable to read Excel workbook: {exc}"]},
        ) from exc

    if not excel_file.sheet_names:
        raise HTTPException(status_code=400, detail={"errors": ["Workbook contains no sheets."]})

    # Choose marks sheet ("Marks" if present, else first sheet)
    marks_sheet_name = next(
        (s for s in excel_file.sheet_names if s.strip().lower() == "marks"),
        excel_file.sheet_names[0],
    )
    marks_df = pd.read_excel(excel_file, sheet_name=marks_sheet_name)
    marks_df.columns = [_normalize_col(c) for c in marks_df.columns]

    errors: list[str] = []
    warnings: list[str] = []

    missing_cols = [c for c in MANDATORY_MARKS_COLUMNS if c not in marks_df.columns]
    if missing_cols:
        raise HTTPException(
            status_code=400,
            detail={
                "errors": [
                    f"Missing mandatory columns in '{marks_sheet_name}': {', '.join(missing_cols)}"
                ]
            },
        )

    if marks_df.empty:
        raise HTTPException(
            status_code=400,
            detail={"errors": [f"Marks sheet '{marks_sheet_name}' has no data rows."]},
        )

    # Drop completely blank trailing rows
    marks_df = marks_df.dropna(how="all").reset_index(drop=True)

    seen_pairs: set[tuple[str, str, str, str]] = set()
    question_meta_consistency: dict[tuple[str, str, str], tuple[str, str, str, float]] = {}
    parsed_rows: list[dict[str, Any]] = []

    has_subject = "subject" in marks_df.columns
    has_exam_date = "exam_date" in marks_df.columns

    for idx, row in marks_df.iterrows():
        row_num = idx + 2  # Excel header is row 1
        row_missing = [
            col
            for col in MANDATORY_MARKS_COLUMNS
            if pd.isna(row[col]) or str(row[col]).strip() == ""
        ]
        if row_missing:
            errors.append(f"Row {row_num}: empty required cell(s) for {', '.join(row_missing)}.")
            continue

        student_id = str(row["student_id"]).strip()
        student_name = str(row["student_name"]).strip()
        class_name = str(row["class_name"]).strip()
        exam_name = str(row["exam_name"]).strip()
        question_id = str(row["question_id"]).strip()
        question_text = str(row["question_text"]).strip()
        unit = str(row["unit"]).strip()
        topic = str(row["topic"]).strip()
        subject = (
            str(row["subject"]).strip()
            if has_subject and not pd.isna(row["subject"]) and str(row["subject"]).strip()
            else default_subject
        )
        exam_date = (
            str(row["exam_date"]).strip()
            if has_exam_date and not pd.isna(row["exam_date"]) and str(row["exam_date"]).strip()
            else None
        )

        try:
            max_marks = float(row["max_marks"])
            marks_obtained = float(row["marks_obtained"])
        except (ValueError, TypeError):
            errors.append(
                f"Row {row_num}: max_marks and marks_obtained must be numeric values."
            )
            continue

        if max_marks <= 0:
            errors.append(f"Row {row_num}: max_marks must be greater than 0 (got {max_marks}).")
            continue
        if marks_obtained < 0:
            errors.append(
                f"Row {row_num}: marks_obtained cannot be negative (got {marks_obtained})."
            )
            continue
        if marks_obtained > max_marks:
            errors.append(
                f"Row {row_num}: marks_obtained ({marks_obtained}) exceeds max_marks ({max_marks}) for {student_id} / {question_id}."
            )
            continue

        pair_key = (student_id, exam_name, class_name, question_id)
        if pair_key in seen_pairs:
            errors.append(
                f"Row {row_num}: duplicate student-question record for ({student_id}, {exam_name}, {question_id})."
            )
            continue
        seen_pairs.add(pair_key)

        q_key = (exam_name, class_name, question_id)
        q_sig = (question_text, unit, topic, max_marks)
        if q_key in question_meta_consistency and question_meta_consistency[q_key] != q_sig:
            errors.append(
                f"Row {row_num}: inconsistent definition for {question_id} in {exam_name} (unit/topic/max_marks differs from earlier row)."
            )
            continue
        question_meta_consistency[q_key] = q_sig

        parsed_rows.append(
            {
                "student_id": student_id,
                "student_name": student_name,
                "class_name": class_name,
                "exam_name": exam_name,
                "subject": subject,
                "exam_date": exam_date,
                "question_id": question_id,
                "question_text": question_text,
                "unit": unit,
                "topic": topic,
                "max_marks": max_marks,
                "marks_obtained": marks_obtained,
            }
        )

    # Parse optional Attendance worksheet if present
    attendance_rows: list[dict[str, Any]] = []
    att_sheet_name = next(
        (s for s in excel_file.sheet_names if s.strip().lower() == "attendance"),
        None,
    )
    if att_sheet_name:
        att_df = pd.read_excel(excel_file, sheet_name=att_sheet_name)
        att_df.columns = [_normalize_col(c) for c in att_df.columns]
        att_df = att_df.dropna(how="all").reset_index(drop=True)
        missing_att = [c for c in OPTIONAL_ATTENDANCE_COLUMNS if c not in att_df.columns]
        if missing_att:
            errors.append(
                f"Attendance sheet '{att_sheet_name}' missing columns: {', '.join(missing_att)}"
            )
        else:
            seen_att: set[tuple[str, str]] = set()
            for idx, row in att_df.iterrows():
                row_num = idx + 2
                if any(pd.isna(row[c]) or str(row[c]).strip() == "" for c in OPTIONAL_ATTENDANCE_COLUMNS):
                    errors.append(f"Attendance row {row_num}: empty required cell.")
                    continue
                s_id = str(row["student_id"]).strip()
                u = str(row["unit"]).strip()
                try:
                    held = int(float(row["classes_held"]))
                    attended = int(float(row["classes_attended"]))
                except (ValueError, TypeError):
                    errors.append(f"Attendance row {row_num}: classes_held and classes_attended must be numeric.")
                    continue
                if held <= 0 or attended < 0 or attended > held:
                    errors.append(
                        f"Attendance row {row_num}: invalid counts ({attended}/{held})."
                    )
                    continue
                if (s_id, u) in seen_att:
                    errors.append(f"Attendance row {row_num}: duplicate record for ({s_id}, {u}).")
                    continue
                seen_att.add((s_id, u))
                attendance_rows.append(
                    {
                        "student_id": s_id,
                        "unit": u,
                        "classes_held": held,
                        "classes_attended": attended,
                    }
                )

    if errors:
        raise HTTPException(
            status_code=400,
            detail={"errors": errors[:25], "warnings": warnings},
        )

    # Persist to SQLite cleanly without overwriting unrelated historical exams
    student_cache: dict[str, Student] = {
        s.student_id: s for s in db.query(Student).all()
    }
    for row in parsed_rows:
        sid = row["student_id"]
        if sid not in student_cache:
            stu = Student(
                student_id=sid,
                name=row["student_name"],
                class_name=row["class_name"],
            )
            db.add(stu)
            db.flush()
            student_cache[sid] = stu
        else:
            stu = student_cache[sid]
            stu.name = row["student_name"]
            stu.class_name = row["class_name"]

    exam_groups: dict[tuple[str, str, str], list[dict[str, Any]]] = {}
    for row in parsed_rows:
        key = (row["exam_name"], row["subject"], row["class_name"])
        exam_groups.setdefault(key, []).append(row)

    created_or_updated_exams: list[Exam] = []
    for (exam_name, subject, class_name), rows in exam_groups.items():
        exam = (
            db.query(Exam)
            .filter(
                Exam.exam_name == exam_name,
                Exam.subject == subject,
                Exam.class_name == class_name,
            )
            .first()
        )
        if not exam:
            exam = Exam(
                exam_name=exam_name,
                subject=subject,
                class_name=class_name,
                exam_date=rows[0]["exam_date"],
                is_synthetic_demo=is_synthetic_demo,
            )
            db.add(exam)
            db.flush()
        else:
            if rows[0]["exam_date"]:
                exam.exam_date = rows[0]["exam_date"]
            exam.is_synthetic_demo = is_synthetic_demo

        # Upsert questions for this exam
        existing_questions = {
            q.question_id: q for q in db.query(Question).filter(Question.exam_id == exam.id).all()
        }
        for row in rows:
            qid = row["question_id"]
            if qid not in existing_questions:
                q_obj = Question(
                    exam_id=exam.id,
                    question_id=qid,
                    question_text=row["question_text"],
                    unit=row["unit"],
                    topic=row["topic"],
                    max_marks=row["max_marks"],
                )
                db.add(q_obj)
                db.flush()
                existing_questions[qid] = q_obj
            else:
                q_obj = existing_questions[qid]
                q_obj.question_text = row["question_text"]
                q_obj.unit = row["unit"]
                q_obj.topic = row["topic"]
                q_obj.max_marks = row["max_marks"]

        # Upsert marks for each (student, question)
        for row in rows:
            stu = student_cache[row["student_id"]]
            q_obj = existing_questions[row["question_id"]]
            existing_mark = (
                db.query(Marks)
                .filter(Marks.student_id == stu.id, Marks.question_id == q_obj.id)
                .first()
            )
            if existing_mark:
                existing_mark.marks_obtained = row["marks_obtained"]
                existing_mark.max_marks = row["max_marks"]
            else:
                db.add(
                    Marks(
                        student_id=stu.id,
                        question_id=q_obj.id,
                        marks_obtained=row["marks_obtained"],
                        max_marks=row["max_marks"],
                    )
                )
        created_or_updated_exams.append(exam)

    # Upsert optional attendance records
    for att in attendance_rows:
        stu = student_cache.get(att["student_id"])
        if not stu:
            warnings.append(
                f"Attendance row skipped: student_id '{att['student_id']}' not found in marks."
            )
            continue
        existing_att = (
            db.query(Attendance)
            .filter(Attendance.student_id == stu.id, Attendance.unit == att["unit"])
            .first()
        )
        if existing_att:
            existing_att.classes_held = att["classes_held"]
            existing_att.classes_attended = att["classes_attended"]
        else:
            db.add(
                Attendance(
                    student_id=stu.id,
                    unit=att["unit"],
                    classes_held=att["classes_held"],
                    classes_attended=att["classes_attended"],
                )
            )

    db.commit()
    for ex in created_or_updated_exams:
        db.refresh(ex)

    return {
        "exam_ids": [ex.id for ex in created_or_updated_exams],
        "exams": [
            {
                "id": ex.id,
                "exam_name": ex.exam_name,
                "subject": ex.subject,
                "class_name": ex.class_name,
            }
            for ex in created_or_updated_exams
        ],
        "rows_processed": len(parsed_rows),
        "students_count": len({r["student_id"] for r in parsed_rows}),
        "attendance_rows_processed": len(attendance_rows),
        "warnings": warnings,
    }
