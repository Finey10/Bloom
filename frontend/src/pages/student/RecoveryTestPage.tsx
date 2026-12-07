import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, BookCheck, CheckCircle2, Sparkles, TrendingUp, XCircle } from 'lucide-react'
import { Badge, Card, EmptyState, LoadingPanel } from '../../components/ui/Primitives'
import { useToast } from '../../components/ui/ToastProvider'
import { useDemo } from '../../hooks/DemoContext'
import { useStudentDashboard } from '../../hooks/useStudentDashboard'
import { api } from '../../services/api'
import type { GeneratedAssessment, QuizSubmissionResult } from '../../types/bloom'

export function RecoveryTestPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const { selectedStudentId } = useDemo()
  const { data, loading, refresh } = useStudentDashboard()

  const initialTopic = searchParams.get('topic') || ''
  const [selectedTopic, setSelectedTopic] = useState(initialTopic)
  const [testQuiz, setTestQuiz] = useState<GeneratedAssessment | null>(null)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [result, setResult] = useState<QuizSubmissionResult | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!selectedTopic && data?.recovery_plans && data.recovery_plans.length > 0) {
      setSelectedTopic(data.recovery_plans[0].topic)
    } else if (!selectedTopic && data?.diagnostics && data.diagnostics.length > 0) {
      setSelectedTopic(data.diagnostics[0].topic)
    }
  }, [data, selectedTopic])

  useEffect(() => {
    setTestQuiz(null)
    setResult(null)
    setAnswers({})
  }, [selectedStudentId])

  if (loading) return <LoadingPanel label="Preparing recovery verification..." />
  if (!data?.has_data) {
    return (
      <EmptyState
        title="No recovery topics found"
        description="Complete diagnostics and a recovery plan first to verify topic improvement."
      />
    )
  }

  const topics = Array.from(
    new Set([
      ...data.recovery_plans.map((p) => p.topic),
      ...data.diagnostics.map((d) => d.topic),
      ...data.questions.map((q) => q.topic),
    ]),
  )

  const handleGenerateTest = async () => {
    if (!selectedTopic) return
    setBusy(true)
    setResult(null)
    setAnswers({})
    try {
      const diag = data.diagnostics.find((d) => d.topic === selectedTopic)
      const generated = await api.generateRecoveryTest(
        selectedStudentId,
        selectedTopic,
        data.selected_exam?.id,
        diag?.id,
      )
      setTestQuiz(generated)
    } catch (err) {
      notify('Could not generate test', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = async () => {
    if (!testQuiz) return
    if (Object.keys(answers).length < testQuiz.questions.length) {
      notify('Answer all 5 questions', 'Select one answer for each question before submitting.', 'info')
      return
    }
    setBusy(true)
    try {
      const payload = testQuiz.questions.map((q) => ({
        question_uid: q.question_uid,
        selected_option: answers[q.question_uid],
      }))
      const res = await api.submitRecoveryTest(testQuiz.quiz_id, payload)
      setResult(res)
      notify('Recovery test graded', `Score: ${res.score}/${res.total_marks} (${res.percentage}%)`, 'success')
      await refresh()
    } catch (err) {
      notify('Submission error', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Badge tone="mint" className="mb-2">
          Step 4 · VERIFY
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">
          Recovery Verification Assessment
        </h1>
        <p className="mt-1 text-sm text-[#CBEFF4]">
          Attempt 5 fresh unseen questions on your target topic to verify real improvement over your initial diagnostic.
        </p>
      </div>

      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <label htmlFor="rec-topic-select" className="block text-xs font-semibold text-[#F4FCFD]">
              Topic to Verify
            </label>
            <select
              id="rec-topic-select"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#296B8C] bg-[#184965] px-3 py-2.5 text-sm font-medium text-[#F4FCFD]"
            >
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={busy || !selectedTopic}
            onClick={handleGenerateTest}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5A0A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#E04C05] disabled:opacity-50"
          >
            <BookCheck className="h-4 w-4" />
            {busy ? 'Generating 5 Questions...' : 'Start 5-Question Recovery Test'}
          </button>
        </div>
      </Card>

      {testQuiz && !result && (
        <Card className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#296B8C] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F4FCFD]">
                Verification Assessment · {testQuiz.topic}
              </h2>
              <p className="text-xs text-[#B5EBF2]">
                5 fresh questions (distinct from initial diagnostic questions). Taking this test does not auto-check your study tasks.
              </p>
            </div>
            <Badge tone={testQuiz.source === 'local_bank' ? 'mint' : 'lavender'}>
              <Sparkles className="h-3 w-3" />
              {testQuiz.source === 'groq'
                ? 'Groq AI Generated'
                : testQuiz.source === 'gemini'
                  ? 'Gemini Generated'
                  : 'Curated Question Bank'}
            </Badge>
          </div>

          <div className="space-y-5">
            {testQuiz.questions.map((q, idx) => (
              <div key={q.question_uid} className="rounded-2xl border border-[#296B8C] bg-[#184965] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4FCFD]">Question {idx + 1} of 5</span>
                  <Badge tone="neutral">{q.difficulty}</Badge>
                </div>
                <p className="mt-2 text-sm font-medium text-[#F4FCFD]">{q.question}</p>
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = answers[q.question_uid] === optIdx
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.question_uid]: optIdx }))
                        }
                        className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                          selected
                            ? 'border-[#64DBE8] bg-[#64DBE8]/18 font-semibold text-[#F4FCFD]'
                            : 'border-[#296B8C] bg-[#184965] text-[#F4FCFD] hover:border-[#FF5A0A]/40'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${
                            selected
                              ? 'border-[#FF5A0A] bg-[#FF5A0A] text-white'
                              : 'border-[#327B9E] text-[#B5EBF2]'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={handleSubmit}
              className="rounded-xl bg-[#FF5A0A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#E04C05] disabled:opacity-50"
            >
              {busy ? 'Evaluating...' : 'Submit Recovery Test'}
            </button>
          </div>
        </Card>
      )}

      {result && (
        <Card className="space-y-5">
          <div className="grid gap-4 rounded-2xl bg-[#184965]/95 p-5 md:grid-cols-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B5EBF2]">
                Initial Diagnostic
              </p>
              <p className="mt-1 text-xl font-bold text-[#F4FCFD]">
                {result.comparison?.initial_score !== null && result.comparison?.initial_score !== undefined
                  ? `${result.comparison.initial_score}/${result.comparison.initial_total} (${result.comparison.initial_percentage}%)`
                  : 'Not taken yet'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B5EBF2]">
                Recovery Assessment
              </p>
              <p className="mt-1 text-xl font-bold text-[#F4FCFD]">
                {result.score}/{result.total_marks} ({result.percentage}%)
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B5EBF2]">
                Net Change
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xl font-bold text-[#F4FCFD]">
                <TrendingUp className="h-5 w-5" />
                {result.comparison?.improvement_percentage_points !== null &&
                result.comparison?.improvement_percentage_points !== undefined
                  ? `${result.comparison.improvement_percentage_points >= 0 ? '+' : ''}${result.comparison.improvement_percentage_points} pp`
                  : `${result.percentage}% baseline`}
              </p>
            </div>
          </div>

          {result.recommendation && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#296B8C] bg-[#184965] p-4 sm:flex-row sm:items-center">
              <p className="text-xs font-medium text-[#F4FCFD]">{result.recommendation}</p>
              <button
                type="button"
                onClick={() => navigate('/student/progress')}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FF5A0A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E04C05]"
              >
                View My Progress <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="space-y-3">
            {result.breakdown.map((item, idx) => (
              <div key={item.question_uid} className="rounded-2xl border border-[#296B8C] bg-[#184965] p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-[#F4FCFD]">
                    {idx + 1}. {item.question}
                  </p>
                  {item.is_correct ? (
                    <Badge tone="mint">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                    </Badge>
                  ) : (
                    <Badge tone="coral">
                      <XCircle className="h-3.5 w-3.5" /> Incorrect
                    </Badge>
                  )}
                </div>
                <div className="mt-2 space-y-1 text-xs">
                  <p className="text-[#F4FCFD]">
                    Your answer: <strong>{item.options[item.selected_option]}</strong>
                  </p>
                  {!item.is_correct && (
                    <p className="text-[#F4FCFD]">
                      Correct answer: <strong>{item.options[item.correct_option]}</strong>
                    </p>
                  )}
                  <p className="mt-1.5 rounded-xl bg-[#184965] p-2.5 text-[#F4FCFD]">
                    <strong>Explanation:</strong> {item.explanation}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
