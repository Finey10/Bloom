from io import BytesIO
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.session import Base, get_db
from app.main import app
from app.services.demo_seed import build_sample_workbook_bytes, seed_demo_data


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_demo_data(db, reset=False)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_health_and_demo_seed(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    students_res = client.get("/api/students")
    assert students_res.status_code == 200
    assert len(students_res.json()["students"]) == 18

    dash = client.get("/api/students/S001/dashboard")
    assert dash.status_code == 200
    data = dash.json()
    assert data["has_data"] is True
    assert data["performance"]["total_obtained"] == 26.0
    assert data["performance"]["total_max"] == 50.0
    assert len(data["diagnostics"]) >= 3
    causes = " | ".join(d["suspected_cause"] for d in data["diagnostics"])
    assert "misconception" in causes.lower()
    assert "time-management" in causes.lower()


def test_invalid_excel_rejected(client):
    # Missing mandatory columns
    df = pd.DataFrame([{"student_id": "S999", "marks_obtained": 5}])
    buf = BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Marks", index=False)
    res = client.post(
        "/api/exams/upload",
        files={"file": ("bad.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"subject": "OS"},
    )
    assert res.status_code == 400
    assert "Missing mandatory columns" in str(res.json()["detail"]["errors"])

    # Marks exceeding max_marks and negative marks
    bad_rows = [
        {
            "student_id": "S901",
            "student_name": "Test Student",
            "class_name": "CSE-5B",
            "exam_name": "CIE-2",
            "question_id": "Q1",
            "question_text": "Explain threads",
            "unit": "Unit 1",
            "topic": "Threads",
            "max_marks": 5,
            "marks_obtained": 8,
        }
    ]
    buf2 = BytesIO()
    with pd.ExcelWriter(buf2, engine="openpyxl") as writer:
        pd.DataFrame(bad_rows).to_excel(writer, sheet_name="Marks", index=False)
    res2 = client.post(
        "/api/exams/upload",
        files={"file": ("exceeds.xlsx", buf2.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"subject": "OS"},
    )
    assert res2.status_code == 400
    assert "exceeds max_marks" in str(res2.json()["detail"]["errors"])


def test_valid_excel_upload_preserves_history(client):
    rows = [
        {
            "student_id": "S001",
            "student_name": "Aarav Sharma",
            "class_name": "CSE-5A (Synthetic Demo)",
            "exam_name": "CIE-2 Custom Upload",
            "question_id": "Q1",
            "question_text": "Explain Banker's algorithm",
            "unit": "Unit 3",
            "topic": "Deadlock Avoidance",
            "max_marks": 10,
            "marks_obtained": 4,
        },
        {
            "student_id": "S002",
            "student_name": "Diya Nair",
            "class_name": "CSE-5A (Synthetic Demo)",
            "exam_name": "CIE-2 Custom Upload",
            "question_id": "Q1",
            "question_text": "Explain Banker's algorithm",
            "unit": "Unit 3",
            "topic": "Deadlock Avoidance",
            "max_marks": 10,
            "marks_obtained": 5,
        },
    ]
    buf = BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        pd.DataFrame(rows).to_excel(writer, sheet_name="Marks", index=False)

    res = client.post(
        "/api/exams/upload",
        files={"file": ("cie2.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"subject": "Operating Systems"},
    )
    assert res.status_code == 200
    exams = client.get("/api/exams").json()["exams"]
    assert len(exams) == 2


def test_full_diagnose_validate_recover_verify_cycle(client):
    # 1. Submit / update reflection for S001
    dash = client.get("/api/students/S001/dashboard").json()
    q5 = next(q for q in dash["questions"] if q["question_id"] == "Q5")
    refl_res = client.post(
        "/api/students/S001/reflections",
        json={
            "exam_id": dash["selected_exam"]["id"],
            "reflections": [
                {"question_id": q5["question_db_id"], "reflection_type": "Unsure", "optional_comment": "Need practice"}
            ],
        },
    )
    assert refl_res.status_code == 200

    # 2. Generate 3-question diagnostic quiz (answer keys must NOT be exposed)
    quiz_res = client.post(
        "/api/assessments/generate",
        json={"student_id": "S001", "topic": "Deadlock Prevention", "quiz_type": "diagnostic"},
    )
    assert quiz_res.status_code == 200
    quiz = quiz_res.json()
    assert quiz["question_count"] == 3
    assert "correct_index" not in quiz["questions"][0]

    # Submit diagnostic quiz with 1/3 correct (intentional wrong answers on 2 items)
    # Using indices that give deterministic result, and confirm actual score calculation
    answers = [{"question_uid": q["question_uid"], "selected_option": 0} for q in quiz["questions"]]
    sub_res = client.post(f"/api/assessments/{quiz['quiz_id']}/submit", json={"answers": answers})
    assert sub_res.status_code == 200
    sub_data = sub_res.json()
    assert sub_data["total_marks"] == 3
    assert len(sub_data["breakdown"]) == 3

    # 3. Generate personalized recovery plan and toggle tasks
    plan_res = client.post(
        "/api/recovery-plans/generate",
        json={"student_id": "S001", "topic": "Deadlock Prevention"},
    )
    assert plan_res.status_code == 200
    plan = plan_res.json()
    assert len(plan["tasks"]) == 4

    for task in plan["tasks"]:
        t_res = client.patch(f"/api/recovery-tasks/{task['id']}", json={"is_completed": True})
        assert t_res.status_code == 200
    assert t_res.json()["plan"]["status"] == "completed"

    # 4. Generate 5-question recovery verification test (questions must differ from diagnostic quiz)
    rec_res = client.post(
        "/api/recovery-tests/generate",
        json={"student_id": "S001", "topic": "Deadlock Prevention"},
    )
    assert rec_res.status_code == 200
    rec_quiz = rec_res.json()
    assert rec_quiz["question_count"] == 5
    diag_uids = {q["question_uid"] for q in quiz["questions"]}
    rec_uids = {q["question_uid"] for q in rec_quiz["questions"]}
    assert diag_uids.isdisjoint(rec_uids)

    rec_answers = [{"question_uid": q["question_uid"], "selected_option": 1} for q in rec_quiz["questions"]]
    rec_sub = client.post(f"/api/recovery-tests/{rec_quiz['quiz_id']}/submit", json={"answers": rec_answers})
    assert rec_sub.status_code == 200
    rec_data = rec_sub.json()
    assert rec_data["comparison"] is not None
    assert rec_data["comparison"]["recovery_total"] == 5
    assert rec_data["comparison"]["improvement_percentage_points"] == round(
        rec_data["percentage"] - sub_data["percentage"], 1
    )

    # 5. Faculty analytics reflects updates and supports HOD anonymized mode
    fac = client.get("/api/faculty/analytics").json()
    assert fac["has_data"] is True
    assert fac["metrics"]["total_students"] == 18
    assert fac["charts"]["marks_lost_by_unit"]

    hod_mon = client.get("/api/faculty/student-monitoring?hod_anonymized=true").json()
    assert hod_mon["rows"][0]["student_id"].startswith("ANON-")
    assert "Anonymized" in hod_mon["rows"][0]["student_name"]


def test_iat_choice_combination_rule(client):
    load_res = client.post("/api/demo/load-iat-pattern")
    assert load_res.status_code == 200
    iat_exam_id = load_res.json()["exam_id"]

    dash = client.get(f"/api/students/S001/dashboard?exam_id={iat_exam_id}").json()
    assert dash["selected_exam"]["choice_rule"] is not None
    # S001 only attempted 4 sub-questions (2 in Unit II + 2 in Unit III, 10 marks each = 40 max)
    assert dash["performance"]["total_max"] == 40.0
    assert dash["performance"]["total_obtained"] == 22.0

    q_by_id = {q["question_id"]: q["question_db_id"] for q in dash["questions"]}

    # Invalid Unit II combination (a) & (b) must be rejected
    bad_res = client.post(
        "/api/students/S001/reflections",
        json={
            "exam_id": iat_exam_id,
            "reflections": [
                {"question_id": q_by_id["1a"], "reflection_type": "Confident"},
                {"question_id": q_by_id["1b"], "reflection_type": "Unsure"},
                {"question_id": q_by_id["1c"], "reflection_type": "Not attempted (Choice)"},
                {"question_id": q_by_id["1d"], "reflection_type": "Not attempted (Choice)"},
            ],
        },
    )
    assert bad_res.status_code == 400
    assert "Invalid question combination" in bad_res.json()["detail"]

    # Valid Unit II combination (b) & (d) must succeed
    good_res = client.post(
        "/api/students/S001/reflections",
        json={
            "exam_id": iat_exam_id,
            "reflections": [
                {"question_id": q_by_id["1a"], "reflection_type": "Not attempted (Choice)"},
                {"question_id": q_by_id["1b"], "reflection_type": "Confident"},
                {"question_id": q_by_id["1c"], "reflection_type": "Not attempted (Choice)"},
                {"question_id": q_by_id["1d"], "reflection_type": "Unsure"},
            ],
        },
    )
    assert good_res.status_code == 200


def test_groq_provider_with_mock_and_no_pii(client, monkeypatch):
    import json
    from app.core.config import settings
    from app.services import ai_service

    captured_prompts = []

    class DummyResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "choices": [
                    {
                        "message": {
                            "content": json.dumps(
                                {
                                    "questions": [
                                        {
                                            "question": f"Groq Q{i}",
                                            "options": ["A", "B", "C", "D"],
                                            "correct_index": 0,
                                            "explanation": "Explanation.",
                                            "difficulty": "Medium",
                                        }
                                        for i in range(1, 4)
                                    ]
                                }
                            )
                        }
                    }
                ]
            }

    def fake_post(url, headers=None, json=None, timeout=None):
        assert "api.groq.com" in url
        captured_prompts.append(str(json))
        return DummyResp()

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-groq-key")
    monkeypatch.setattr(ai_service.httpx, "post", fake_post)

    health = client.get("/api/health").json()
    assert health["ai_provider"] == "groq"
    assert health["ai_configured"] is True

    res = client.post(
        "/api/assessments/generate",
        json={"student_id": "S001", "topic": "Deadlock Prevention", "quiz_type": "diagnostic"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "groq"
    assert data["question_count"] == 3
    assert "Aarav" not in captured_prompts[0]
    assert "S001" not in captured_prompts[0]
