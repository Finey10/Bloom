import json
import re
from typing import Any, Optional
import httpx
from app.core.config import settings

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"


def get_active_ai_provider() -> str:
    if settings.GROQ_API_KEY:
        return "groq"
    if settings.GEMINI_API_KEY:
        return "gemini"
    return "local_bank"


def _extract_json_block(text: str) -> Optional[Any]:
    if not text:
        return None
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    try:
        return json.loads(cleaned)
    except Exception:
        return None


def _validate_questions_payload(data: Any, expected_count: int, topic: str) -> Optional[list[dict[str, Any]]]:
    if not isinstance(data, dict) or not isinstance(data.get("questions"), list):
        return None
    valid: list[dict[str, Any]] = []
    for idx, q in enumerate(data["questions"]):
        if not isinstance(q, dict):
            continue
        prompt = str(q.get("question", "")).strip()
        options = q.get("options")
        correct_index = q.get("correct_index")
        explanation = str(q.get("explanation", "")).strip()
        difficulty = str(q.get("difficulty", "Medium")).strip()
        if (
            not prompt
            or not isinstance(options, list)
            or len(options) != 4
            or any(not str(opt).strip() for opt in options)
            or not isinstance(correct_index, int)
            or not (0 <= correct_index <= 3)
            or not explanation
        ):
            continue
        valid.append(
            {
                "question_uid": f"ai_{abs(hash(prompt)) % 1000000}_{idx}",
                "question": prompt,
                "options": [str(o).strip() for o in options],
                "correct_index": correct_index,
                "explanation": explanation,
                "topic": topic,
                "difficulty": difficulty if difficulty in ("Easy", "Medium", "Hard") else "Medium",
            }
        )
    if len(valid) < expected_count:
        return None
    return valid[:expected_count]


def _validate_plan_payload(data: Any, topic: str) -> Optional[dict[str, Any]]:
    if not isinstance(data, dict) or not isinstance(data.get("tasks"), list) or len(data["tasks"]) < 4:
        return None
    tasks = []
    for idx, t in enumerate(data["tasks"][:4], start=1):
        if not isinstance(t, dict) or not str(t.get("title", "")).strip():
            return None
        tasks.append(
            {
                "day_number": idx,
                "title": str(t["title"]).strip(),
                "description": str(t.get("description", "")).strip() or f"Focused study on {topic}.",
                "estimated_duration": str(t.get("estimated_duration", "35 mins")).strip(),
            }
        )
    resources = data.get("recommended_resources") or []
    return {
        "title": str(data.get("title") or f"4-Day {topic} Recovery Plan").strip(),
        "description": str(data.get("description") or f"Structured plan targeting {topic}.").strip(),
        "recommended_resources": [str(r) for r in resources[:4]] if isinstance(resources, list) else [],
        "tasks": tasks,
    }


def _call_groq_json(prompt: str) -> Optional[Any]:
    if not settings.GROQ_API_KEY:
        return None
    try:
        res = httpx.post(
            GROQ_CHAT_URL,
            headers={
                "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": settings.GROQ_MODEL,
                "messages": [
                    {
                        "role": "system",
                        "content": "You are an educational assessment assistant. Always respond with valid JSON only.",
                    },
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0.4,
                "response_format": {"type": "json_object"},
            },
            timeout=15.0,
        )
        res.raise_for_status()
        payload = res.json()
        content = payload["choices"][0]["message"]["content"]
        return _extract_json_block(content)
    except Exception:
        return None


def _call_gemini_json(prompt: str) -> Optional[Any]:
    if not settings.GEMINI_API_KEY:
        return None
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.4,
            ),
        )
        return _extract_json_block(getattr(response, "text", "") or "")
    except Exception:
        return None


def generate_quiz_with_ai(
    subject: str,
    topic: str,
    count: int,
    quiz_type: str,
    suspected_cause: Optional[str] = None,
    exclude_questions: Optional[list[str]] = None,
) -> tuple[Optional[list[dict[str, Any]]], str]:
    """Generate quiz via Groq (primary) or Gemini (optional fallback). Never sends student PII."""
    excluded_text = ""
    if exclude_questions:
        excluded_text = (
            "\nDo NOT repeat or closely paraphrase these existing questions:\n- "
            + "\n- ".join(exclude_questions[:10])
        )

    prompt = f"""Generate exactly {count} multiple-choice questions for a college {subject} {quiz_type} assessment on the topic "{topic}".
Context (no student PII): Probable learning pattern = {suspected_cause or "Topic review"}.
{excluded_text}

Return STRICT JSON matching this schema:
{{
  "questions": [
    {{
      "question": "Clear conceptual or applied MCQ stem",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "explanation": "Concise 1-2 sentence explanation of why the correct choice holds.",
      "difficulty": "Easy"
    }}
  ]
}}
Rules:
- Exactly 4 options per question.
- correct_index must be integer 0, 1, 2, or 3.
- difficulty must be Easy, Medium, or Hard.
- Return JSON only."""

    if settings.GROQ_API_KEY:
        parsed = _call_groq_json(prompt)
        validated = _validate_questions_payload(parsed, count, topic)
        if validated:
            return validated, "groq"

    if settings.GEMINI_API_KEY:
        parsed = _call_gemini_json(prompt)
        validated = _validate_questions_payload(parsed, count, topic)
        if validated:
            return validated, "gemini"

    return None, "local_bank"


def generate_recovery_plan_with_ai(
    subject: str,
    topic: str,
    suspected_cause: str,
    quiz_score_pct: Optional[float] = None,
) -> Optional[dict[str, Any]]:
    """Generate 4-day recovery plan via Groq (primary) or Gemini (optional). Never sends PII."""
    score_hint = f"Latest micro-assessment score: {quiz_score_pct:.0f}%." if quiz_score_pct is not None else ""
    prompt = f"""Create a realistic 4-day academic recovery plan for a college student studying {subject}, focused on "{topic}".
Suspected root cause: {suspected_cause}. {score_hint}

Return STRICT JSON:
{{
  "title": "Short motivating plan title",
  "description": "1-2 sentence overview tailored to the suspected cause.",
  "recommended_resources": ["Resource 1", "Resource 2", "Resource 3"],
  "tasks": [
    {{
      "day_number": 1,
      "title": "Short task title",
      "description": "Actionable 1-2 sentence study task",
      "estimated_duration": "30 mins"
    }}
  ]
}}
Exactly 4 tasks (day_number 1 through 4). Return JSON only."""

    if settings.GROQ_API_KEY:
        parsed = _call_groq_json(prompt)
        validated = _validate_plan_payload(parsed, topic)
        if validated:
            return validated

    if settings.GEMINI_API_KEY:
        parsed = _call_gemini_json(prompt)
        validated = _validate_plan_payload(parsed, topic)
        if validated:
            return validated

    return None
