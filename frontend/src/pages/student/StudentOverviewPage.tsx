import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  Brain,
  CheckSquare,
  ClipboardCheck,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Badge,
  Card,
  EmptyState,
  EvidenceBadge,
  LoadingPanel,
  StatCard,
} from '../../components/ui/Primitives'
import { useStudentDashboard } from '../../hooks/useStudentDashboard'

export function StudentOverviewPage() {
  const [selectedExamId, setSelectedExamId] = useState<number | undefined>(undefined)
  const { data, loading, error } = useStudentDashboard(selectedExamId)

  if (loading) return <LoadingPanel label="Loading your academic recovery overview..." />
  if (error || !data) {
    return (
      <EmptyState
        title="Unable to load student overview"
        description={error || 'Please ensure the Bloom backend is running on port 8000.'}
      />
    )
  }

  if (!data.has_data || !data.performance || !data.selected_exam) {
    return (
      <EmptyState
        title={`Welcome back, ${data.student.name}.`}
        description="No exam marks have been uploaded for your class yet. Ask your faculty member to upload the CIE Excel sheet in the Faculty Portal."
      />
    )
  }

  const { performance, selected_exam, available_exams, unit_performance, diagnostics, recovery_plans } = data

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#243B32]">
              Welcome back, {data.student.name}.
            </h1>
            {selected_exam.is_synthetic_demo && (
              <Badge tone="lavender">Synthetic Demo Dataset</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-[#7E8981]">
            {data.student.student_id} · {data.student.class_name} · {selected_exam.subject} ({selected_exam.exam_name})
          </p>
        </div>

        {available_exams.length > 1 && (
          <select
            value={selected_exam.id}
            onChange={(e) => setSelectedExamId(Number(e.target.value))}
            className="rounded-xl border border-[#DCE2DA] bg-white px-3 py-2 text-xs font-medium text-[#26352D]"
          >
            {available_exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.exam_name} · {ex.subject}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Latest Exam Score"
          value={`${performance.total_obtained} / ${performance.total_max}`}
          subtext={`${performance.percentage}% · Class avg ${performance.class_average_percentage}%`}
          tone="mint"
          icon={<Award className="h-4 w-4" />}
        />
        <StatCard
          label="Topics Needing Attention"
          value={performance.topics_requiring_attention}
          subtext={`${performance.marks_lost} marks lost across ${unit_performance.length} units`}
          tone="coral"
          icon={<Brain className="h-4 w-4" />}
        />
        <StatCard
          label="Recovery Tasks"
          value={`${performance.completed_recovery_tasks} / ${performance.total_recovery_tasks}`}
          subtext={
            recovery_plans.length > 0
              ? `${recovery_plans.length} active plan(s)`
              : 'Generate a plan from diagnostics'
          }
          tone="lavender"
          icon={<CheckSquare className="h-4 w-4" />}
        />
        <StatCard
          label="Recovery Improvement"
          value={
            performance.latest_improvement_pp !== null
              ? `${performance.latest_improvement_pp >= 0 ? '+' : ''}${performance.latest_improvement_pp} pp`
              : 'Pending Test'
          }
          subtext={
            performance.latest_improvement_pp !== null
              ? 'Measured vs initial diagnostic'
              : 'Complete a recovery test to measure gain'
          }
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      {/* Reflection Completion Banner */}
      {performance.reflections_completed < performance.total_questions && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#D8E2D6] bg-[#E7F0E7]/70 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-[#243B32]">
              Complete your 30-second post-exam reflections ({performance.reflections_completed}/
              {performance.total_questions} tagged)
            </p>
            <p className="text-xs text-[#4D5951]">
              Tagging how each question felt helps Bloom distinguish concept gaps from exam-time pacing issues.
            </p>
          </div>
          <Link
            to="/student/diagnostics"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#243B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B2D26]"
          >
            Tag Questions Now <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Main Split: Unit Chart + Top Diagnostics */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#26352D]">Unit-Wise Performance</h2>
              <p className="text-xs text-[#7E8981]">
                Score percentage vs marks lost per unit in {selected_exam.exam_name}
              </p>
            </div>
            <Badge tone="neutral">{performance.percentage}% Overall</Badge>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={unit_performance} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAE4" vertical={false} />
                <XAxis dataKey="unit" tick={{ fill: '#4D5951', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#7E8981', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E5EAE4',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="percentage" name="Score %" fill="#243B32" radius={[8, 8, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {unit_performance.map((u) => (
              <div
                key={u.unit}
                className="flex items-center justify-between rounded-xl border border-[#ECEFEA] bg-[#F7F8F4] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#26352D]">{u.unit}</span>
                <span className="text-[#7E8981]">
                  {u.marks_obtained}/{u.max_marks} ({u.marks_lost} lost)
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#26352D]">Your Learning Diagnostics</h2>
              <p className="text-xs text-[#7E8981]">Evidence-backed hypotheses, not certainties</p>
            </div>
            <Link to="/student/diagnostics" className="text-xs font-semibold text-[#243B32] hover:underline">
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {diagnostics.length === 0 ? (
              <p className="rounded-xl bg-[#F7F8F4] p-4 text-xs text-[#7E8981]">
                No major learning gaps flagged for this exam. Great job!
              </p>
            ) : (
              diagnostics.slice(0, 3).map((d) => (
                <div key={d.id} className="rounded-xl border border-[#E5EAE4] bg-[#F7F8F4] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#26352D]">{d.topic}</span>
                    <EvidenceBadge level={d.confidence_level} />
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#243B32]">{d.suspected_cause}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-[#7E8981]">{d.evidence}</p>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#9A422C]">-{d.marks_lost} marks</span>
                    <Link
                      to={`/student/quiz?topic=${encodeURIComponent(d.topic)}&diagnosticId=${d.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#243B32] hover:underline"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" /> Validate with 3-Q Quiz
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Quick Action Workflow Strip */}
      <Card className="bg-white">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#26352D]">Continue Your Recovery Loop</h2>
            <p className="text-xs text-[#7E8981]">
              Validate a suspected gap with a 3-question check, follow your 4-day plan, and verify improvement.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/student/quiz"
              className="rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-3.5 py-2 text-xs font-semibold text-[#243B32] hover:bg-[#E7F0E7]"
            >
              1. Diagnostic Quiz
            </Link>
            <Link
              to="/student/recovery-plan"
              className="rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-3.5 py-2 text-xs font-semibold text-[#243B32] hover:bg-[#E7F0E7]"
            >
              2. Recovery Plan
            </Link>
            <Link
              to="/student/recovery-test"
              className="rounded-xl bg-[#243B32] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1B2D26]"
            >
              3. Recovery Test
            </Link>
          </div>
        </div>
      </Card>
    </div>
  )
}
