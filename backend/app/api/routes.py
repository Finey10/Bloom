from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import get_db
from app.models.models import Diagnostic, Exam, Marks, Question, RecoveryPlan, Student
from app.schemas.schemas import (
    AssessmentGenerateRequest,
    HealthResponse,
    QuizSubmitRequest,
    RecoveryPlanGenerateRequest,
    RecoveryTaskUpdateRequest,
    RecoveryTestGenerateRequest,
    ReflectionSubmitRequest,
)
from app.services.ai_service import get_active_ai_provider
from app.services.analytics_service import (
    get_faculty_overview_and_analytics,
    get_student_monitoring_table,
)
from app.services.demo_seed import build_sample_workbook_bytes, seed_demo_data, seed_iat_pattern_exam
from app.services.diagnostic_engine import run_diagnostics_for_exam
from app.services.excel_service import parse_and_import_excel
from app.services.quiz_service import (
    generate_assessment,
    get_assessment_results,
    submit_assessment,
)
from app.services.recovery_service import (
    generate_recovery_plan,
    serialize_recovery_plan,
    update_recovery_task,
)
from app.services.student_service import get_student_dashboard_data, save_student_reflections

router = APIRouter(prefix="/api")


@router.get("/health", response_model=HealthResponse, tags=["General"])
def health_check():
    provider = get_active_ai_provider()
    return HealthResponse(
        status="ok",
        app="Bloom Academic Recovery & Learning Intelligence",
        ai_provider=provider,
        ai_configured=provider != "local_bank",
        gemini_configured=bool(settings.GEMINI_API_KEY),
    )


@router.get("/demo/sample-template", tags=["Data & Demo"])
def download_sample_template():
    content = build_sample_workbook_bytes()
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="bloom_demo_marks.xlsx"'},
    )


@router.post("/demo/reset", tags=["Data & Demo"])
def reset_demo_data(db: Session = Depends(get_db)):
    result = seed_demo_data(db, reset=True)
    return {"message": "Synthetic demo dataset reset cleanly.", **result}


@router.post("/demo/load-iat-pattern", tags=["Data & Demo"])
def load_iat_pattern_demo(db: Session = Depends(get_db)):
    result = seed_iat_pattern_exam(db)
    return {
        "message": "Loaded IAT-2 Cloud Computing Platform (P24CS5043) choice-combination demo.",
        **result,
    }


@router.post("/exams/upload", tags=["Data & Demo"])
async def upload_exam_excel(
    file: UploadFile = File(...),
    subject: str = Form("Operating Systems"),
    db: Session = Depends(get_db),
):
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail={"errors": ["Uploaded file is empty."]})

    upload_summary = parse_and_import_excel(
        file_bytes=file_bytes,
        filename=file.filename or "upload.xlsx",
        db=db,
        default_subject=subject.strip() or "Operating Systems",
        is_synthetic_demo=False,
    )

    total_diags = 0
    for eid in upload_summary["exam_ids"]:
        total_diags += run_diagnostics_for_exam(db, eid)

    return {
        "message": "Workbook validated, imported, and analyzed successfully.",
        **upload_summary,
        "diagnostics_generated": total_diags,
    }


@router.get("/exams", tags=["Data & Demo"])
def list_exams(db: Session = Depends(get_db)):
    exams = db.query(Exam).order_by(Exam.created_at.desc()).all()
    results = []
    for ex in exams:
        questions = db.query(Question).filter(Question.exam_id == ex.id).all()
        q_ids = [q.id for q in questions]
        marks = db.query(Marks).filter(Marks.question_id.in_(q_ids)).all() if q_ids else []
        stu_ids = {m.student_id for m in marks}
        total_max = sum(q.max_marks for q in questions)
        avg_pct = (
            round((sum(m.marks_obtained for m in marks) / sum(m.max_marks for m in marks)) * 100.0, 1)
            if marks and sum(m.max_marks for m in marks) > 0
            else 0.0
        )
        results.append(
            {
                "id": ex.id,
                "exam_name": ex.exam_name,
                "subject": ex.subject,
                "class_name": ex.class_name,
                "exam_date": ex.exam_date,
                "is_synthetic_demo": ex.is_synthetic_demo,
                "student_count": len(stu_ids),
                "question_count": len(questions),
                "total_max_marks": total_max,
                "average_percentage": avg_pct,
                "created_at": ex.created_at,
            }
        )
    return {"exams": results}


@router.get("/exams/{exam_id}/overview", tags=["Data & Demo"])
def get_exam_overview(exam_id: int, db: Session = Depends(get_db)):
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail=f"Exam {exam_id} not found.")
    return get_faculty_overview_and_analytics(db, exam_id=exam_id)


@router.get("/students", tags=["Student"])
def list_students(db: Session = Depends(get_db)):
    students = db.query(Student).order_by(Student.student_id).all()
    return {
        "students": [
            {
                "id": s.id,
                "student_id": s.student_id,
                "name": s.name,
                "class_name": s.class_name,
            }
            for s in students
        ]
    }


@router.get("/students/{student_id}/dashboard", tags=["Student"])
def student_dashboard(
    student_id: str,
    exam_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    return get_student_dashboard_data(db, student_id_str=student_id, exam_id=exam_id)


@router.post("/students/{student_id}/reflections", tags=["Student"])
def submit_student_reflections(
    student_id: str,
    payload: ReflectionSubmitRequest,
    db: Session = Depends(get_db),
):
    return save_student_reflections(
        db=db,
        student_id_str=student_id,
        reflections_input=[r.model_dump() for r in payload.reflections],
        exam_id=payload.exam_id,
    )


@router.get("/students/{student_id}/diagnostics", tags=["Student"])
def list_student_diagnostics(
    student_id: str,
    exam_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id}' not found.")
    q = db.query(Diagnostic).filter(Diagnostic.student_id == student.id)
    if exam_id:
        q = q.filter(Diagnostic.exam_id == exam_id)
    diags = q.order_by(Diagnostic.marks_lost.desc()).all()
    return {
        "student_id": student.student_id,
        "diagnostics": [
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
            for d in diags
        ],
    }


@router.get("/students/{student_id}/recovery-plans", tags=["Student"])
def list_student_recovery_plans(student_id: str, db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.student_id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student '{student_id}' not found.")
    plans = (
        db.query(RecoveryPlan)
        .filter(RecoveryPlan.student_id == student.id)
        .order_by(RecoveryPlan.created_at.desc())
        .all()
    )
    return {
        "student_id": student.student_id,
        "recovery_plans": [serialize_recovery_plan(p) for p in plans],
    }


@router.patch("/recovery-tasks/{task_id}", tags=["Recovery"])
def toggle_recovery_task(
    task_id: int,
    payload: RecoveryTaskUpdateRequest,
    db: Session = Depends(get_db),
):
    return update_recovery_task(db, task_id=task_id, is_completed=payload.is_completed)


@router.post("/assessments/generate", tags=["Assessments"])
def generate_diagnostic_assessment(
    payload: AssessmentGenerateRequest,
    db: Session = Depends(get_db),
):
    return generate_assessment(
        db=db,
        student_id_str=payload.student_id,
        topic=payload.topic,
        quiz_type=payload.quiz_type,
        exam_id=payload.exam_id,
        diagnostic_id=payload.diagnostic_id,
    )


@router.post("/assessments/{assessment_id}/submit", tags=["Assessments"])
def submit_diagnostic_assessment(
    assessment_id: int,
    payload: QuizSubmitRequest,
    db: Session = Depends(get_db),
):
    return submit_assessment(
        db=db,
        quiz_id=assessment_id,
        answers=[a.model_dump() for a in payload.answers],
    )


@router.get("/assessments/{assessment_id}/results", tags=["Assessments"])
def assessment_results(assessment_id: int, db: Session = Depends(get_db)):
    return get_assessment_results(db=db, quiz_id=assessment_id)


@router.post("/recovery-plans/generate", tags=["Recovery"])
def create_recovery_plan(
    payload: RecoveryPlanGenerateRequest,
    db: Session = Depends(get_db),
):
    return generate_recovery_plan(
        db=db,
        student_id_str=payload.student_id,
        topic=payload.topic,
        diagnostic_id=payload.diagnostic_id,
    )


@router.post("/recovery-tests/generate", tags=["Recovery"])
def generate_recovery_verification_test(
    payload: RecoveryTestGenerateRequest,
    db: Session = Depends(get_db),
):
    return generate_assessment(
        db=db,
        student_id_str=payload.student_id,
        topic=payload.topic,
        quiz_type="recovery",
        exam_id=payload.exam_id,
        diagnostic_id=payload.diagnostic_id,
    )


@router.post("/recovery-tests/{test_id}/submit", tags=["Recovery"])
def submit_recovery_verification_test(
    test_id: int,
    payload: QuizSubmitRequest,
    db: Session = Depends(get_db),
):
    return submit_assessment(
        db=db,
        quiz_id=test_id,
        answers=[a.model_dump() for a in payload.answers],
    )


@router.get("/faculty/overview", tags=["Faculty"])
def faculty_overview(
    exam_id: Optional[int] = Query(None),
    class_name: Optional[str] = Query(None),
    subject: Optional[str] = Query(None),
    unit: Optional[str] = Query(None),
    topic: Optional[str] = Query(None),
    hod_anonymized: bool = Query(False),
    db: Session = Depends(get_db),
):
    return get_faculty_overview_and_analytics(
        db=db,
        exam_id=exam_id,
        class_name=class_name,
        subject=subject,
        unit=unit,
        topic=topic,
        hod_anonymized=hod_anonymized,
    )


@router.get("/faculty/analytics", tags=["Faculty"])
def faculty_analytics(
    exam_id: Optional[int] = Query(None),
    class_name: Optional[str] = Query(None),
    subject: Optional[str] = Query(None),
    unit: Optional[str] = Query(None),
    topic: Optional[str] = Query(None),
    hod_anonymized: bool = Query(False),
    db: Session = Depends(get_db),
):
    return get_faculty_overview_and_analytics(
        db=db,
        exam_id=exam_id,
        class_name=class_name,
        subject=subject,
        unit=unit,
        topic=topic,
        hod_anonymized=hod_anonymized,
    )


@router.get("/faculty/student-monitoring", tags=["Faculty"])
def faculty_student_monitoring(
    exam_id: Optional[int] = Query(None),
    class_name: Optional[str] = Query(None),
    subject: Optional[str] = Query(None),
    unit: Optional[str] = Query(None),
    topic: Optional[str] = Query(None),
    hod_anonymized: bool = Query(False),
    db: Session = Depends(get_db),
):
    return get_student_monitoring_table(
        db=db,
        exam_id=exam_id,
        class_name=class_name,
        subject=subject,
        unit=unit,
        topic=topic,
        hod_anonymized=hod_anonymized,
    )
