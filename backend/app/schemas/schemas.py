from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


ReflectionType = Literal[
    "Confident",
    "Unsure",
    "Ran out of time",
    "Could not recall the concept",
    "Not attempted (Choice)",
]


class HealthResponse(BaseModel):
    status: str
    app: str
    ai_provider: str
    ai_configured: bool
    gemini_configured: bool


class StudentSummary(BaseModel):
    id: int
    student_id: str
    name: str
    class_name: str


class ExamSummary(BaseModel):
    id: int
    exam_name: str
    subject: str
    class_name: str
    exam_date: Optional[str] = None
    is_synthetic_demo: bool = False
    student_count: int = 0
    question_count: int = 0
    total_max_marks: float = 0.0
    average_percentage: float = 0.0
    created_at: datetime


class ReflectionItemInput(BaseModel):
    question_id: int
    reflection_type: ReflectionType
    optional_comment: Optional[str] = None


class ReflectionSubmitRequest(BaseModel):
    exam_id: Optional[int] = None
    reflections: list[ReflectionItemInput] = Field(..., min_length=1)


class AssessmentGenerateRequest(BaseModel):
    student_id: str
    topic: str
    exam_id: Optional[int] = None
    diagnostic_id: Optional[int] = None
    quiz_type: Literal["diagnostic", "recovery"] = "diagnostic"


class RecoveryTestGenerateRequest(BaseModel):
    student_id: str
    topic: str
    exam_id: Optional[int] = None
    diagnostic_id: Optional[int] = None


class QuizAnswerItem(BaseModel):
    question_uid: str
    selected_option: int


class QuizSubmitRequest(BaseModel):
    answers: list[QuizAnswerItem]


class RecoveryPlanGenerateRequest(BaseModel):
    student_id: str
    diagnostic_id: Optional[int] = None
    topic: str


class RecoveryTaskUpdateRequest(BaseModel):
    is_completed: bool


class UploadValidationErrorDetail(BaseModel):
    errors: list[str]
    warnings: list[str] = []


class GenericMessageResponse(BaseModel):
    message: str
    details: Optional[dict[str, Any]] = None
