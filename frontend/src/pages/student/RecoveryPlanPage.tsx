import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
} from 'lucide-react'
import { Badge, Card, EmptyState, LoadingPanel } from '../../components/ui/Primitives'
import { useToast } from '../../components/ui/ToastProvider'
import { useDemo } from '../../hooks/DemoContext'
import { useStudentDashboard } from '../../hooks/useStudentDashboard'
import { api } from '../../services/api'

export function RecoveryPlanPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { selectedStudentId } = useDemo()
  const { data, loading, refresh } = useStudentDashboard()

  const [selectedTopic, setSelectedTopic] = useState('')
  const [creating, setCreating] = useState(false)
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null)

  if (loading) return <LoadingPanel label="Loading personalized recovery plans..." />
  if (!data?.has_data) {
    return (
      <EmptyState
        title="No recovery plans available yet"
        description="Upload exam data first so Bloom can diagnose focus areas and generate a personalized recovery plan."
      />
    )
  }

  const candidateTopics = Array.from(
    new Set([
      ...data.diagnostics.map((d) => d.topic),
      ...data.questions.map((q) => q.topic),
    ]),
  )
  const topicToCreate = selectedTopic || candidateTopics[0] || ''

  const handleGeneratePlan = async () => {
    if (!topicToCreate) return
    setCreating(true)
    try {
      const diag = data.diagnostics.find((d) => d.topic === topicToCreate)
      await api.generateRecoveryPlan(selectedStudentId, topicToCreate, diag?.id)
      notify('Recovery plan created', `4-day study plan ready for ${topicToCreate}.`, 'success')
      await refresh()
    } catch (err) {
      notify('Could not generate plan', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setCreating(false)
    }
  }

  const handleToggleTask = async (taskId: number, current: boolean) => {
    setUpdatingTaskId(taskId)
    try {
      await api.toggleRecoveryTask(taskId, !current)
      await refresh()
    } catch (err) {
      notify('Update failed', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setUpdatingTaskId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge tone="coral" className="mb-2">
            Step 3 · RECOVER
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">
            Personalized Recovery Plans
          </h1>
          <p className="mt-1 text-sm text-[#CBEFF4]">
            Complete daily targeted tasks, then verify your mastery with a fresh 5-question recovery assessment.
          </p>
        </div>

        {candidateTopics.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={topicToCreate}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="rounded-xl border border-[#296B8C] bg-[#184965] px-3 py-2 text-xs font-medium text-[#F4FCFD]"
            >
              {candidateTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={creating}
              onClick={handleGeneratePlan}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A0A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E04C05] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {creating ? 'Generating...' : 'Generate Plan'}
            </button>
          </div>
        )}
      </div>

      {data.recovery_plans.length === 0 ? (
        <EmptyState
          title="No active recovery plans yet"
          description="Pick one of your diagnosed topics above and click Generate Plan to create a personalized 4-day study roadmap."
          action={
            <button
              type="button"
              disabled={creating || !topicToCreate}
              onClick={handleGeneratePlan}
              className="rounded-xl bg-[#FF5A0A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#E04C05]"
            >
              Create Plan for {topicToCreate}
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {data.recovery_plans.map((plan) => (
            <Card key={plan.id} className="space-y-5 p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-[#296B8C] pb-4 md:flex-row md:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={plan.status === 'completed' ? 'mint' : 'lavender'}>
                      {plan.status === 'completed' ? 'Plan Completed' : 'In Progress'}
                    </Badge>
                    <span className="text-xs font-medium text-[#B5EBF2]">{plan.topic}</span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-[#F4FCFD]">{plan.title}</h2>
                  <p className="mt-1 text-xs text-[#B5EBF2]">{plan.description}</p>
                </div>

                <div className="min-w-[200px]">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#F4FCFD]">
                    <span>
                      {plan.completed_tasks} / {plan.total_tasks} tasks
                    </span>
                    <span>{plan.completion_percentage}%</span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#296B8C]">
                    <div
                      className="h-full rounded-full bg-[#FF5A0A] transition-all"
                      style={{ width: `${plan.completion_percentage}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 4 Daily Study Cards */}
              <div className="grid gap-4 md:grid-cols-2">
                {plan.tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                      task.is_completed
                        ? 'border-[#64DBE8]/55 bg-[#64DBE8]/12'
                        : 'border-[#296B8C] bg-[#184965]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={task.is_completed ? 'mint' : 'neutral'}>
                          Day {task.day_number}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#B5EBF2]">
                          <Clock className="h-3 w-3" /> {task.estimated_duration}
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-sm font-semibold text-[#F4FCFD]">{task.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#F4FCFD]">{task.description}</p>
                    </div>

                    <button
                      type="button"
                      disabled={updatingTaskId === task.id}
                      onClick={() => handleToggleTask(task.id, task.is_completed)}
                      className={`mt-4 inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        task.is_completed
                          ? 'border-[#FF5A0A] bg-[#FF5A0A] text-white'
                          : 'border-[#296B8C] bg-[#184965] text-[#F4FCFD] hover:bg-[#184965]'
                      }`}
                    >
                      {task.is_completed ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                        </>
                      ) : (
                        <>
                          <Circle className="h-3.5 w-3.5" /> Mark as completed
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {/* Resources + Next Step */}
              <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#184965] p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4FCFD]">
                    <BookOpen className="h-3.5 w-3.5 text-[#F4FCFD]" /> Recommended Resources
                  </p>
                  <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs text-[#B5EBF2]">
                    {plan.recommended_resources.map((res) => (
                      <li key={res}>{res}</li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(`/student/recovery-test?topic=${encodeURIComponent(plan.topic)}`)
                  }
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#FF5A0A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E04C05]"
                >
                  Take Recovery Verification Test <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
