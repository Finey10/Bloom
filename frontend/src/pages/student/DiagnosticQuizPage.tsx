import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ClipboardCheck, Sparkles, XCircle } from 'lucide-react'
import { Badge, Card, EmptyState, LoadingPanel } from '../../components/ui/Primitives'
import { useToast } from '../../components/ui/ToastProvider'
import { useDemo } from '../../hooks/DemoContext'
import { useStudentDashboard } from '../../hooks/useStudentDashboard'
import { api } from '../../services/api'
import type { GeneratedAssessment, QuizSubmissionResult } from '../../types/bloom'

export function DiagnosticQuizPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const { selectedStudentId } = useDemo()
  const { data, loading, refresh } = useStudentDashboard()

  const initialTopic = searchParams.get('topic') || ''
  const initialDiagId = searchParams.get('diagnosticId')
    ? Number(searchParams.get('diagnosticId'))
    : undefined

  const [selectedTopic, setSelectedTopic] = useState(initialTopic)
  const [quiz, setQuiz] = useState<GeneratedAssessment | null>(null)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [result, setResult] = useState<QuizSubmissionResult | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!selectedTopic && data?.diagnostics && data.diagnostics.length > 0) {
      setSelectedTopic(data.diagnostics[0].topic)
    } else if (!selectedTopic && data?.questions && data.questions.length > 0) {
      setSelectedTopic(data.questions[0].topic)
    }
  }, [data, selectedTopic])

  useEffect(() => {
    setQuiz(null)
    setResult(null)
    setAnswers({})
  }, [selectedStudentId])

  if (loading) return <LoadingPanel label="Loading diagnostic quiz options..." />
  if (!data?.has_data) {
    return (
      <EmptyState
        title="No exam topics available"
        description="Upload exam results in the Faculty Portal to unlock topic-specific diagnostic micro-assessments."
      />
    )
  }

  const availableTopics = Array.from(
    new Set([
      ...data.diagnostics.map((d) => d.topic),
      ...data.questions.map((q) => q.topic),
    ]),
  )

  const handleStartQuiz = async () => {
    if (!selectedTopic) return
    setBusy(true)
    setResult(null)
    setAnswers({})
    try {
      const matchingDiag = data.diagnostics.find((d) => d.topic === selectedTopic)
      const generated = await api.generateDiagnosticAssessment(
        selectedStudentId,
        selectedTopic,
        data.selected_exam?.id,
        initialDiagId || matchingDiag?.id,
      )
      setQuiz(generated)
    } catch (err) {
      notify('Could not generate quiz', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = async () => {
    if (!quiz) return
    if (Object.keys(answers).length < quiz.questions.length) {
      notify('Answer all questions', 'Select one choice for every question before submitting.', 'info')
      return
    }
    setBusy(true)
    try {
      const payload = quiz.questions.map((q) => ({
        question_uid: q.question_uid,
        selected_option: answers[q.question_uid],
      }))
      const res = await api.submitAssessment(quiz.quiz_id, payload)
      setResult(res)
      notify('Assessment graded', `Score: ${res.score}/${res.total_marks} (${res.percentage}%)`, 'success')
      await refresh()
    } catch (err) {
      notify('Submission error', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleGeneratePlan = async () => {
    if (!selectedTopic) return
    setBusy(true)
    try {
      const matchingDiag = data.diagnostics.find((d) => d.topic === selectedTopic)
      await api.generateRecoveryPlan(selectedStudentId, selectedTopic, matchingDiag?.id)
      notify('Recovery plan generated', `Created 4-day plan for ${selectedTopic}.`, 'success')
      navigate('/student/recovery-plan')
    } catch (err) {
      notify('Error generating plan', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Badge tone="lavender" className="mb-2">
          Step 2 · VALIDATE
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">
          Let&apos;s understand where you need help.
        </h1>
        <p className="mt-1 text-sm text-[#CBEFF4]">
          Take a quick 3-question diagnostic micro-assessment to validate or refine a suspected learning gap.
        </p>
      </div>

      {/* Topic Picker */}
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <label htmlFor="diag-topic-select" className="block text-xs font-semibold text-[#F4FCFD]">
              Target Topic to Validate
            </label>
            <select
              id="diag-topic-select"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#296B8C] bg-[#184965] px-3 py-2.5 text-sm font-medium text-[#F4FCFD]"
            >
              {availableTopics.map((t) => {
                const diag = data.diagnostics.find((d) => d.topic === t)
                return (
                  <option key={t} value={t}>
                    {t} {diag ? `(${diag.suspected_cause} · -${diag.marks_lost} marks)` : ''}
                  </option>
                )
              })}
            </select>
          </div>

          <button
            type="button"
            disabled={busy || !selectedTopic}
            onClick={handleStartQuiz}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5A0A] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#E04C05] disabled:opacity-50"
          >
            <ClipboardCheck className="h-4 w-4" />
            {busy ? 'Preparing Quiz...' : quiz ? 'Generate New 3-Q Check' : 'Start 3-Question Check'}
          </button>
        </div>
      </Card>

      {/* Active Quiz */}
      {quiz && !result && (
        <Card className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#296B8C] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F4FCFD]">
                Diagnostic Check · {quiz.topic}
              </h2>
              <p className="text-xs text-[#B5EBF2]">
                3 multiple-choice questions · Answer keys remain hidden until submission
              </p>
            </div>
            <Badge tone={quiz.source === 'local_bank' ? 'mint' : 'lavender'}>
              <Sparkles className="h-3 w-3" />
              {quiz.source === 'groq'
                ? 'Groq AI Generated'
                : quiz.source === 'gemini'
                  ? 'Gemini Generated'
                  : 'Curated Topic Bank'}
            </Badge>
          </div>

          <div className="space-y-5">
            {quiz.questions.map((q, idx) => (
              <div key={q.question_uid} className="rounded-2xl border border-[#296B8C] bg-[#184965] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F4FCFD]">Question {idx + 1} of 3</span>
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
              {busy ? 'Grading...' : 'Submit Diagnostic Quiz'}
            </button>
          </div>
        </Card>
      )}

      {/* Results & Diagnostic Refinement */}
      {result && (
        <Card className="space-y-5">
          <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#184965]/95 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F4FCFD]">
                Diagnostic Result · {result.topic}
              </p>
              <p className="mt-1 text-2xl font-bold text-[#F4FCFD]">
                {result.score} / {result.total_marks} ({result.percentage}%)
              </p>
              {result.diagnostic_update && (
                <p className="mt-1 text-xs font-medium text-[#F4FCFD]">{result.diagnostic_update}</p>
              )}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGeneratePlan}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A0A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E04C05]"
            >
              Build 4-Day Recovery Plan <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3">
            {result.breakdown.map((item, idx) => (
              <div
                key={item.question_uid}
                className="rounded-2xl border border-[#296B8C] bg-[#184965] p-4"
              >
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

                <div className="mt-2.5 space-y-1 text-xs">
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
