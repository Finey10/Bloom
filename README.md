# bloom. — Grow beyond your grades.

An academic recovery and learning intelligence platform that turns existing question-wise exam marks and 30-second post-exam student reflections into evidence-backed root-cause diagnostics, micro-assessments, personalized recovery plans, and verified before-and-after improvement.

> **Core Workflow:** `DIAGNOSE → VALIDATE → RECOVER → VERIFY`

---

## Architecture

- **Frontend (`bloom/frontend`)**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts + Lucide Icons.
- **Backend (`bloom/backend`)**: Python 3.11 + FastAPI + SQLAlchemy + SQLite + Pandas + OpenPyXL + Pydantic.
- **Optional AI (`ai_service.py`)**: Backend-only `google-genai` Gemini integration (never exposes API keys to the frontend and never sends student PII). Works 100% offline using deterministic diagnostic rules, curated topic-tagged question banks, and structured recovery plan templates.

### Folder Structure

```text
bloom/
├── backend/
│   ├── app/
│   │   ├── api/routes.py               # FastAPI REST endpoints
│   │   ├── core/config.py              # Environment & CORS configuration
│   │   ├── database/session.py         # SQLite SQLAlchemy engine & session
│   │   ├── models/models.py            # 12 relational models
│   │   ├── schemas/schemas.py          # Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── ai_service.py           # Optional backend-only Gemini wrapper
│   │   │   ├── analytics_service.py    # Live faculty & HOD anonymized analytics
│   │   │   ├── demo_seed.py            # Synthetic 18-student OS CIE-1 seeder
│   │   │   ├── diagnostic_engine.py    # Deterministic Rules A–F engine
│   │   │   ├── excel_service.py        # Pandas/OpenPyXL validation & import
│   │   │   ├── quiz_service.py         # 3-Q diagnostic & 5-Q recovery quizzes
│   │   │   ├── recovery_service.py     # 4-day recovery plans & task updates
│   │   │   └── student_service.py      # Student dashboard & reflection updates
│   │   └── main.py                     # FastAPI entrypoint & lifespan seeding
│   ├── tests/test_bloom_api.py         # End-to-end API & validation pytest suite
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/                 # Shared UI primitives, toast, filters
│   │   ├── hooks/                      # Demo role context & data hooks
│   │   ├── layouts/PortalLayout.tsx    # Top bar + role-specific sidebars
│   │   ├── pages/
│   │   │   ├── landing/                # Bloom landing page
│   │   │   ├── student/                # 6 Student Portal views
│   │   │   └── faculty/                # 6 Faculty Portal views
│   │   ├── services/api.ts             # Typed REST client
│   │   └── types/bloom.ts              # Shared TypeScript interfaces
│   └── package.json
└── sample_data/
    └── demo_marks.xlsx                 # Generated synthetic 18-student Excel workbook
```

---

## Setup & Running Locally

### 1. Backend (`http://localhost:8000`)

```bash
cd bloom/backend
pip install -r requirements.txt
# Optional: copy .env.example to .env and set GEMINI_API_KEY if desired
uvicorn app.main:app --reload --port 8000
```

- **Swagger API Docs:** `http://localhost:8000/docs`
- On startup, SQLite (`bloom.db`) is initialized automatically and seeded with a clearly labelled **synthetic 18-student Operating Systems CIE-1 demo dataset** (including `sample_data/demo_marks.xlsx`).

### 2. Frontend (`http://localhost:5173`)

```bash
cd bloom/frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Demo Walkthrough & Credentials

> **Note:** Bloom uses a **demo role switcher and Student ID selector** for hackathon demonstration. It is not production authentication.

- **Preconfigured Demo Student ID:** `S001` (`Aarav Sharma`) — pre-seeded with marks across 4 units, Unit 2 attendance dip, and sample post-exam reflections.
- **Faculty Portal:** Switch via the top navbar or Landing Page. Toggle **HOD Anonymized** mode in the top bar/filter bar to inspect anonymized aggregate data.
- **Reset Demo Data:** Available in `Faculty Portal → Upload Results → Reset Demo Data` (or `POST /api/demo/reset`).

---

## Sample Excel Format

- **Marks Sheet** (mandatory columns):
  `student_id`, `student_name`, `class_name`, `exam_name`, `question_id`, `question_text`, `unit`, `topic`, `max_marks`, `marks_obtained`
- **Attendance Sheet** (optional):
  `student_id`, `unit`, `classes_held`, `classes_attended`

Download the ready-to-use workbook from **Faculty Portal → Upload Results → Download Sample Template** (`GET /api/demo/sample-template`).

---

## Running Automated Tests

```bash
cd bloom/backend
python -m pytest -v
```
