import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brain, CheckCircle2, ClipboardCheck, ListChecks, Save } from 'lucide-react'
import {
  Badge,
  Card,
  EmptyState,
  EvidenceBadge,
  LoadingPanel,
} from '../../components/ui/Primitives'
import { useToast } from '../../components/ui/ToastProvider'
import { useDemo } from '../../hooks/DemoContext'
import { useStudentDashboard } from '../../hooks/useStudentDashboard'
import { api } from '../../services/api'
import type { ReflectionType } from '../../types/bloom'

const REFLECTION_OPTIONS: ReflectionType[] = [
  'Confident',
  'Unsure',
  'Ran out of time',
  'Could not recall the concept',
]

export function StudentDiagnosticsPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { selectedStudentId } = useDemo()
  const { data, loading, error, refresh } = useStudentDashboard()

  const [draftReflections, setDraftReflections] = useState<
    Record<number, { reflection_type: ReflectionType; optional_comment: string }>
  >({})
  const [saving, setSaving] = useState(false)
  const [generatingPlanTopic, setGeneratingPlanTopic] = useState<string | null>(null)

  useEffect(() => {
    if (!data?.questions) return
    const next: Record<number, { reflection_type: ReflectionType; optional_comment: string }> = {}
    for (const q of data.questions) {
      if (q.reflection_type) {
        next[q.question_db_id] = {
          reflection_type: q.reflection_type,
          optional_comment: q.optional_comment || '',
        }
      }
    }
    setDraftReflections(next)
  }, [data])

  if (loading) return <LoadingPanel label="Analyzing question marks and reflections..." />
  if (error || !data) {
    return <EmptyState title="Unable to load diagnostics" description={error || 'Backend unavailable.'} />
  }
  if (!data.has_data || !data.selected_exam) {
    return (
      <EmptyState
        title="No exam results yet"
        description="Diagnostics appear as soon as your faculty uploads an exam marks workbook."
      />
    )
  }

  const handleSelectTag = (questionDbId: number, type: ReflectionType) => {
    setDraftReflections((prev) => ({
      ...prev,
      [questionDbId]: {
        reflection_type: type,
        optional_comment: prev[questionDbId]?.optional_comment || '',
      },
    }))
  }

  const handleSaveReflections = async () => {
    const items = Object.entries(draftReflections).map(([qId, val]) => ({
      question_id: Number(qId),
      reflection_type: val.reflection_type,
      optional_comment: val.optional_comment || undefined,
    }))
    if (items.length === 0) {
      notify('Select at least one reflection', 'Tap how a question felt before saving.', 'info')
      return
    }
    setSaving(true)
    try {
      const res = await api.submitReflections(selectedStudentId, data.selected_exam!.id, items)
      notify('Diagnostics updated', `${res.reflections_saved} reflection(s) saved.`, 'success')
      await refresh()
    } catch (err) {
      notify('Failed to save reflections', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleCreatePlan = async (topic: string, diagnosticId: number) => {
    setGeneratingPlanTopic(topic)
    try {
      await api.generateRecoveryPlan(selectedStudentId, topic, diagnosticId)
      notify('Recovery plan ready', `4-day study plan generated for ${topic}.`, 'success')
      navigate('/student/recovery-plan')
    } catch (err) {
      notify('Could not create plan', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setGeneratingPlanTopic(null)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">My Diagnostics</h1>
        <p className="mt-1 text-sm text-[#CBEFF4]">
          Combine your 30-second post-exam reflections with question marks to uncover probable root causes.
        </p>
      </div>

      {/* Step 1: Post-Exam Reflection Tapper */}
      <Card>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#F4FCFD]">
              Post-Exam Reflections ({data.selected_exam.exam_name})
            </h2>
            <p className="text-xs text-[#B5EBF2]">
              Tap how each question felt right after the exam—no answer-paper upload required.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveReflections}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A0A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#E04C05] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Updating Diagnostics...' : 'Save Reflections & Re-Analyze'}
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {data.questions.map((q) => {
            const current = draftReflections[q.question_db_id]?.reflection_type
            return (
              <div
                key={q.question_db_id}
                className="rounded-2xl border border-[#296B8C] bg-[#184965] p-4"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="forest">{q.question_id}</Badge>
                      <Badge tone="mint">{q.unit}</Badge>
                      <span className="text-sm font-semibold text-[#F4FCFD]">{q.topic}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#F4FCFD]">{q.question_text}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-sm font-semibold text-[#F4FCFD]">
                      {q.marks_obtained} / {q.max_marks}
                    </span>
                    <p className="text-[11px] text-[#B5EBF2]">
                      {q.marks_lost > 0 ? `-${q.marks_lost} lost` : 'Full marks'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {REFLECTION_OPTIONS.map((opt) => {
                    const active = current === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectTag(q.question_db_id, opt)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'border-[#FF5A0A] bg-[#FF5A0A] text-white'
                            : 'border-[#296B8C] bg-[#184965] text-[#F4FCFD] hover:border-[#FF5A0A]/40'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Step 2: Evidence-Backed Root-Cause Cards */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#64DBE8]">Evidence-Backed Diagnostic Hypotheses</h2>
            <p className="text-xs text-[#CBEFF4]">
              Presented as probable causes supported by marks, reflections, attendance, and class trends.
            </p>
          </div>
          <Badge tone="neutral">{data.diagnostics.length} topic(s)</Badge>
        </div>

        {data.diagnostics.length === 0 ? (
          <EmptyState
            title="No learning gaps flagged"
            description="Your scores across all units are strong, with no significant mark loss detected."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.diagnostics.map((d) => (
              <Card key={d.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-medium text-[#B5EBF2]">{d.unit}</span>
                      <h3 className="text-base font-semibold text-[#F4FCFD]">{d.topic}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <EvidenceBadge level={d.confidence_level} />
                      <Badge tone={d.status === 'resolved' ? 'mint' : d.status === 'refined' ? 'lavender' : 'neutral'}>
                        {d.status}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl bg-[#184965] p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4FCFD]">
                      <Brain className="h-3.5 w-3.5" />
                      Probable Cause: {d.suspected_cause}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F4FCFD]">{d.evidence}</p>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#B5EBF2]">
                    <strong className="text-[#F4FCFD]">Suggested next step:</strong> {d.recommended_action}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#215875] pt-3">
                  <span className="text-xs font-semibold text-[#FF8F57]">Marks lost: {d.marks_lost}</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/student/quiz?topic=${encodeURIComponent(d.topic)}&diagnosticId=${d.id}`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#296B8C] bg-[#184965] px-3 py-1.5 text-xs font-semibold text-[#F4FCFD] hover:bg-[#1E5676]"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      3-Q Quiz
                    </button>
                    <button
                      type="button"
                      disabled={generatingPlanTopic === d.topic}
                      onClick={() => handleCreatePlan(d.topic, d.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A0A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E04C05] disabled:opacity-50"
                    >
                      {generatingPlanTopic === d.topic ? (
                        'Building...'
                      ) : (
                        <>
                          <ListChecks className="h-3.5 w-3.5" /> Recovery Plan
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Attendance Context */}
      {data.attendance.length > 0 && (
        <Card>
          <h3 className="text-sm font-semibold text-[#F4FCFD]">Unit Attendance Context</h3>
          <p className="mt-0.5 text-xs text-[#B5EBF2]">
            Low attendance is surfaced only as a possible contributing factor (missed learning opportunities), never as sole proof of why marks were lost.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.attendance.map((a) => (
              <div
                key={a.unit}
                className="flex items-center justify-between rounded-xl border border-[#296B8C] bg-[#184965] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#F4FCFD]">{a.unit}</p>
                  <p className="text-[#B5EBF2]">
                    {a.classes_attended}/{a.classes_held} classes
                  </p>
                </div>
                <Badge tone={a.percentage < 75 ? 'coral' : 'mint'}>
                  <CheckCircle2 className="h-3 w-3" /> {a.percentage}%
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
