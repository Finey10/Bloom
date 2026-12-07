from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(String(64), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False)
    class_name = Column(String(80), nullable=False, index=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    marks = relationship("Marks", back_populates="student", cascade="all, delete-orphan")
    reflections = relationship("Reflection", back_populates="student", cascade="all, delete-orphan")
    diagnostics = relationship("Diagnostic", back_populates="student", cascade="all, delete-orphan")
    quizzes = relationship("Quiz", back_populates="student", cascade="all, delete-orphan")
    recovery_plans = relationship("RecoveryPlan", back_populates="student", cascade="all, delete-orphan")
    attendance_records = relationship("Attendance", back_populates="student", cascade="all, delete-orphan")


class Faculty(Base):
    __tablename__ = "faculty"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    department = Column(String(120), nullable=False)


class Exam(Base):
    __tablename__ = "exams"

    id = Column(Integer, primary_key=True, index=True)
    exam_name = Column(String(120), nullable=False, index=True)
    subject = Column(String(120), nullable=False)
    class_name = Column(String(80), nullable=False, index=True)
    exam_date = Column(String(40), nullable=True)
    is_synthetic_demo = Column(Boolean, default=False, nullable=False)
    choice_rule_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint("exam_name", "subject", "class_name", name="uq_exam_identity"),
    )

    questions = relationship("Question", back_populates="exam", cascade="all, delete-orphan")
    diagnostics = relationship("Diagnostic", back_populates="exam", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    exam_id = Column(Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id = Column(String(40), nullable=False)
    question_text = Column(Text, nullable=False)
    unit = Column(String(60), nullable=False, index=True)
    topic = Column(String(160), nullable=False, index=True)
    bloom_level = Column(String(16), nullable=True)
    max_marks = Column(Float, nullable=False)

    __table_args__ = (
        UniqueConstraint("exam_id", "question_id", name="uq_exam_question"),
    )

    exam = relationship("Exam", back_populates="questions")
    marks = relationship("Marks", back_populates="question", cascade="all, delete-orphan")
    reflections = relationship("Reflection", back_populates="question", cascade="all, delete-orphan")


class Marks(Base):
    __tablename__ = "marks"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id = Column(Integer, ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True)
    marks_obtained = Column(Float, nullable=False)
    max_marks = Column(Float, nullable=False)

    __table_args__ = (
        UniqueConstraint("student_id", "question_id", name="uq_student_question_marks"),
    )

    student = relationship("Student", back_populates="marks")
    question = relationship("Question", back_populates="marks")


class Reflection(Base):
    __tablename__ = "reflections"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id = Column(Integer, ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True)
    reflection_type = Column(String(64), nullable=False)
    optional_comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint("student_id", "question_id", name="uq_student_question_reflection"),
    )

    student = relationship("Student", back_populates="reflections")
    question = relationship("Question", back_populates="reflections")


class Diagnostic(Base):
    __tablename__ = "diagnostics"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    exam_id = Column(Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True)
    unit = Column(String(60), nullable=False)
    topic = Column(String(160), nullable=False, index=True)
    suspected_cause = Column(String(160), nullable=False)
    evidence = Column(Text, nullable=False)
    reflection_evidence = Column(Text, nullable=True)
    class_evidence = Column(Text, nullable=True)
    confidence_level = Column(String(40), nullable=False)  # Strong evidence | Moderate evidence | Limited evidence
    marks_lost = Column(Float, nullable=False, default=0.0)
    recommended_action = Column(Text, nullable=False)
    status = Column(String(40), nullable=False, default="active")  # active | validated | refined | resolved
    created_at = Column(DateTime, default=utcnow, nullable=False)

    student = relationship("Student", back_populates="diagnostics")
    exam = relationship("Exam", back_populates="diagnostics")
    recovery_plans = relationship("RecoveryPlan", back_populates="diagnostic", cascade="all, delete-orphan")


class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    exam_id = Column(Integer, ForeignKey("exams.id", ondelete="SET NULL"), nullable=True)
    diagnostic_id = Column(Integer, ForeignKey("diagnostics.id", ondelete="SET NULL"), nullable=True)
    topic = Column(String(160), nullable=False, index=True)
    quiz_type = Column(String(40), nullable=False)  # diagnostic | recovery
    questions_json = Column(Text, nullable=False)
    source = Column(String(40), nullable=False, default="local_bank")  # gemini | local_bank
    created_at = Column(DateTime, default=utcnow, nullable=False)

    student = relationship("Student", back_populates="quizzes")
    attempts = relationship("QuizAttempt", back_populates="quiz", cascade="all, delete-orphan")


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False, index=True)
    score = Column(Integer, nullable=False)
    total_marks = Column(Integer, nullable=False)
    submitted_answers = Column(Text, nullable=False)
    completed_at = Column(DateTime, default=utcnow, nullable=False)

    quiz = relationship("Quiz", back_populates="attempts")


class RecoveryPlan(Base):
    __tablename__ = "recovery_plans"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    diagnostic_id = Column(Integer, ForeignKey("diagnostics.id", ondelete="SET NULL"), nullable=True)
    topic = Column(String(160), nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    recommended_resources = Column(Text, nullable=True)
    status = Column(String(40), nullable=False, default="in_progress")  # in_progress | completed
    created_at = Column(DateTime, default=utcnow, nullable=False)

    student = relationship("Student", back_populates="recovery_plans")
    diagnostic = relationship("Diagnostic", back_populates="recovery_plans")
    tasks = relationship(
        "RecoveryTask",
        back_populates="recovery_plan",
        cascade="all, delete-orphan",
        order_by="RecoveryTask.day_number",
    )


class RecoveryTask(Base):
    __tablename__ = "recovery_tasks"

    id = Column(Integer, primary_key=True, index=True)
    recovery_plan_id = Column(Integer, ForeignKey("recovery_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    day_number = Column(Integer, nullable=False)
    estimated_duration = Column(String(60), nullable=False, default="30 mins")
    is_completed = Column(Boolean, default=False, nullable=False)

    recovery_plan = relationship("RecoveryPlan", back_populates="tasks")


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    unit = Column(String(60), nullable=False, index=True)
    classes_held = Column(Integer, nullable=False)
    classes_attended = Column(Integer, nullable=False)

    __table_args__ = (
        UniqueConstraint("student_id", "unit", name="uq_student_unit_attendance"),
    )

    student = relationship("Student", back_populates="attendance_records")
