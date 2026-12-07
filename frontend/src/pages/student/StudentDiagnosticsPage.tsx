import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Brain, ClipboardCheck, ListChecks, Lock, Save, Sparkles } from 'lucide-react'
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
import type { ReflectionType, StudentQuestionRow } from '../../types/bloom'

const REFLECTION_OPTIONS: ReflectionType[] = [
  'Confident',
  'Unsure',
  'Ran out of time',
  'Could not recall the concept',
]

function extractSubLetter(questionId: string): string {
  const letters = questionId.toLowerCase().replace(/[^a-z]/g, '')
  return letters ? letters[letters.length - 1] : questionId.toLowerCase()
}

export function StudentDiagnosticsPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { selectedStudentId } = useDemo()
  const [selectedExamId, setSelectedExamId] = useState<number | undefined>(undefined)
  const { data, loading, error, refresh } = useStudentDashboard(selectedExamId)

  const [draftReflections, setDraftReflections] = useState<
    Record<number, { reflection_type: ReflectionType; optional_comment: string }>
  >({})
  const [saving, setSaving] = useState(false)
  const [loadingIat, setLoadingIat] = useState(false)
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

  const choiceRule = data.selected_exam.choice_rule
  const hasIatExam = data.available_exams.some((ex) => ex.exam_name.includes('IAT-2'))

  const handleLoadIatPattern = async () => {
    setLoadingIat(true)
    try {
      const res = await api.loadIatPatternDemo()
      notify('IAT-2 Choice Pattern ready', res.message, 'success')
      setSelectedExamId(res.exam_id)
      await refresh()
    } catch (err) {
      notify('Could not load IAT-2 demo', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setLoadingIat(false)
    }
  }

  // Group questions by Unit when choice_rule is active
  const questionsByUnit: Record<string, StudentQuestionRow[]> = {}
  for (const q of data.questions) {
    if (!questionsByUnit[q.unit]) questionsByUnit[q.unit] = []
    questionsByUnit[q.unit].push(q)
  }

  const getUnitActiveCombo = (unitQuestions: StudentQuestionRow[]): string[] => {
    const letters = unitQuestions
      .filter((q) => {
        const t = draftReflections[q.question_db_id]?.reflection_type
        return t && t !== 'Not attempted (Choice)'
      })
      .map((q) => extractSubLetter(q.question_id))
      .sort()
    return letters
  }

  const isValidUnitCombo = (letters: string[]): boolean => {
    if (!choiceRule) return true
    if (letters.length !== choiceRule.questions_per_unit) return false
    const sorted = [...letters].sort()
    return choiceRule.allowed_combinations.some(
      (c) => c.length === sorted.length && [...c].sort().every((val, idx) => val === sorted[idx]),
    )
  }

  const handleSelectCombination = (unitQuestions: StudentQuestionRow[], combo: string[]) => {
    setDraftReflections((prev) => {
      const next = { ...prev }
      for (const q of unitQuestions) {
        const letter = extractSubLetter(q.question_id)
        const isChosen = combo.includes(letter)
        const existing = next[q.question_db_id]
        if (isChosen) {
          next[q.question_db_id] = {
            reflection_type:
              existing?.reflection_type && existing.reflection_type !== 'Not attempted (Choice)'
                ? existing.reflection_type
                : 'Confident',
            optional_comment: existing?.optional_comment || '',
          }
        } else {
          next[q.question_db_id] = {
            reflection_type: 'Not attempted (Choice)',
            optional_comment: '',
          }
        }
      }
      return next
    })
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

  const invalidUnits = choiceRule
    ? Object.entries(questionsByUnit)
        .filter(([, uQs]) => !isValidUnitCombo(getUnitActiveCombo(uQs)))
        .map(([unitName]) => unitName)
    : []

  const handleSaveReflections = async () => {
    if (choiceRule && invalidUnits.length > 0) {
      notify(
        'Invalid IAT combination',
        `Select a valid 2-question combination for: ${invalidUnits.join(', ')}`,
        'error',
      )
      return
    }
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">My Diagnostics</h1>
          <p className="mt-1 text-sm text-[#CBEFF4]">
            Combine your 30-second post-exam reflections with question marks to uncover probable root causes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.available_exams.length > 1 && (
            <select
              value={data.selected_exam.id}
              onChange={(e) => setSelectedExamId(Number(e.target.value))}
              className="rounded-xl border border-[#296B8C] bg-[#184965] px-3 py-2 text-xs font-medium text-[#F4FCFD]"
            >
              {data.available_exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.exam_name} · {ex.subject}
                </option>
              ))}
            </select>
          )}
          {!hasIatExam && (
            <button
              type="button"
              disabled={loadingIat}
              onClick={handleLoadIatPattern}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#64DBE8]/55 bg-[#64DBE8]/15 px-3 py-2 text-xs font-semibold text-[#64DBE8] hover:bg-[#64DBE8]/25 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {loadingIat ? 'Loading IAT-2...' : 'Try IAT-2 Choice Pattern'}
            </button>
          )}
        </div>
      </div>

      {/* Step 1: Post-Exam Reflection Tapper */}
      <Card>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#F4FCFD]">
              Post-Exam Reflections ({data.selected_exam.exam_name})
            </h2>
            <p className="text-xs text-[#B5EBF2]">
              {choiceRule
                ? 'Select the exact 2-question combination you attempted per unit, then tag how those 2 felt.'
                : 'Tap how each question felt right after the exam—no answer-paper upload required.'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving || invalidUnits.length > 0}
            onClick={handleSaveReflections}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A0A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#E04C05] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Updating Diagnostics...' : 'Save Reflections & Re-Analyze'}
          </button>
        </div>

        {choiceRule && (
          <div className="mt-4 rounded-2xl border border-[#64DBE8]/55 bg-[#64DBE8]/12 p-4 text-xs text-[#F4FCFD]">
            <p className="font-semibold text-[#64DBE8]">IAT Choice-Combination Rule Active</p>
            <p className="mt-1 text-[#F4FCFD]">{choiceRule.instruction}</p>
            <p className="mt-1 text-[11px] text-[#B5EBF2]">
              Note: Combinations like (a) &amp; (b) are blocked (both are L2). Unchosen sub-questions are marked{' '}
              <strong>Not attempted (Choice)</strong> and excluded from lost-mark diagnostics.
            </p>
          </div>
        )}

        {choiceRule ? (
          <div className="mt-5 space-y-6">
            {Object.entries(questionsByUnit).map(([unitName, uQs]) => {
              const activeCombo = getUnitActiveCombo(uQs)
              const comboValid = isValidUnitCombo(activeCombo)
              const roman = ['i', 'ii', 'iii', 'iv', 'v']
              return (
                <div key={unitName} className="space-y-3 rounded-2xl border border-[#296B8C] bg-[#184965] p-4">
                  <div className="flex flex-col justify-between gap-2 border-b border-[#215875] pb-3 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2">
                      <Badge tone="forest">{unitName}</Badge>
                      <span className="text-xs font-semibold text-[#F4FCFD]">
                        Choose your attempted 2-question combination:
                      </span>
                    </div>
                    {!comboValid && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#FF8F57]">
                        <AlertCircle className="h-3.5 w-3.5" /> Select 1 valid pair
                      </span>
                    )}
                  </div>

                  {/* Combination Pills */}
                  <div className="flex flex-wrap gap-2">
                    {choiceRule.allowed_combinations.map((combo, idx) => {
                      const sorted = [...combo].sort()
                      const isSelected =
                        sorted.length === activeCombo.length &&
                        sorted.every((v, i) => v === activeCombo[i])
                      return (
                        <button
                          key={combo.join('-')}
                          type="button"
                          onClick={() => handleSelectCombination(uQs, combo)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            isSelected
                              ? 'border-[#FF5A0A] bg-[#FF5A0A] text-white'
                              : 'border-[#296B8C] bg-[#12384E] text-[#F4FCFD] hover:border-[#64DBE8]/60'
                          }`}
                        >
                          {roman[idx] || idx + 1}) ({combo[0]}) &amp; ({combo[1]})
                        </button>
                      )
                    })}
                    <span
                      className="inline-flex items-center gap-1 rounded-xl border border-dashed border-[#FF5A0A]/55 bg-[#FF5A0A]/15 px-3 py-1.5 text-[11px] text-[#FF8F57]"
                      title="Both (a) and (b) are L2 cognitive level, so this pair is not permitted"
                    >
                      <Lock className="h-3 w-3" /> (a) &amp; (b) Disallowed (L2+L2)
                    </span>
                  </div>

                  {/* Sub-questions */}
                  <div className="space-y-2.5 pt-1">
                    {uQs.map((q) => {
                      const current = draftReflections[q.question_db_id]?.reflection_type
                      const isSkippedChoice = current === 'Not attempted (Choice)'
                      return (
                        <div
                          key={q.question_db_id}
                          className={`rounded-2xl border p-4 transition ${
                            isSkippedChoice
                              ? 'border-[#215875] bg-[#12384E]/60 opacity-60'
                              : 'border-[#296B8C] bg-[#12384E]'
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge tone={isSkippedChoice ? 'neutral' : 'forest'}>{q.question_id}</Badge>
                                {q.bloom_level && <Badge tone="lavender">BL: {q.bloom_level}</Badge>}
                                <span className="text-sm font-semibold text-[#F4FCFD]">{q.topic}</span>
                              </div>
                              <p className="mt-1 text-xs text-[#F4FCFD]">{q.question_text}</p>
                            </div>
                            <div className="shrink-0 text-right">
                              {isSkippedChoice ? (
                                <Badge tone="neutral">Not attempted (Choice)</Badge>
                              ) : (
                                <>
                                  <span className="text-sm font-semibold text-[#F4FCFD]">
                                    {q.marks_obtained} / {q.max_marks}
                                  </span>
                                  <p className="text-[11px] text-[#B5EBF2]">
                                    {q.marks_lost > 0 ? `-${q.marks_lost} lost` : 'Full marks'}
                                  </p>
                                </>
                              )}
                            </div>
                          </div>

                          {!isSkippedChoice && (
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
                                        : 'border-[#296B8C] bg-[#184965] text-[#F4FCFD] hover:border-[#64DBE8]/60'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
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
                        {q.bloom_level && <Badge tone="lavender">BL: {q.bloom_level}</Badge>}
                        <span className="text-sm font-semibold text-[#F4FCFD]">{q.topic}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#D8F6FA]">{q.question_text}</p>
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
                              : 'border-[#296B8C] bg-[#184965] text-[#D8F6FA] hover:border-[#64DBE8]/60'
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
        )}
      </Card>

      {/* Step 2: Evidence-Backed Root-Cause Cards */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#64DBE8]">Evidence-Backed Diagnostic Hypotheses</h2>
            <p className="text-xs text-[#CBEFF4]">
              Presented as probable causes supported by marks, reflections, and class trends.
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

    </div>
  )
}
