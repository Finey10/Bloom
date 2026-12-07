import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ArrowRight, TrendingUp } from 'lucide-react'
import {
  Badge,
  Card,
  EmptyState,
  EvidenceBadge,
  LoadingPanel,
} from '../../components/ui/Primitives'
import { useStudentDashboard } from '../../hooks/useStudentDashboard'

export function StudentProgressPage() {
  const { data, loading } = useStudentDashboard()

  if (loading) return <LoadingPanel label="Loading recovery verification progress..." />
  if (!data?.has_data) {
    return (
      <EmptyState
        title="No progress records yet"
        description="Complete diagnostic checks and recovery tests to track measurable improvement."
      />
    )
  }

  const comparisons = data.progress_comparisons
  const chartData = comparisons.map((c) => ({
    topic: c.topic.length > 20 ? `${c.topic.slice(0, 18)}…` : c.topic,
    initial: c.initial_percentage ?? 0,
    recovery: c.recovery_percentage ?? 0,
  }))

  const remainingGaps = data.diagnostics.filter((d) => d.status !== 'resolved')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">My Progress</h1>
        <p className="mt-1 text-sm text-[#CBEFF4]">
          Before-and-after comparison based strictly on your actual diagnostic and recovery assessment attempts.
        </p>
      </div>

      {comparisons.length === 0 ? (
        <EmptyState
          title="No assessments completed yet"
          description="Take a 3-question Diagnostic Quiz and a 5-question Recovery Test to measure before-and-after topic mastery."
          action={
            <Link
              to="/student/quiz"
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A0A] px-4 py-2 text-xs font-semibold text-white"
            >
              Start Diagnostic Quiz <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <h2 className="text-base font-semibold text-[#F4FCFD]">
              Initial Diagnostic vs Recovery Score (%)
            </h2>
            <p className="text-xs text-[#B5EBF2]">Actual scores across verified topics</p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#215875" vertical={false} />
                  <XAxis dataKey="topic" tick={{ fill: '#CBEFF4', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="initial" name="Initial Diagnostic %" fill="#64DBE8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="recovery" name="Recovery Test %" fill="#FF5A0A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="lg:col-span-5">
            <h2 className="text-base font-semibold text-[#F4FCFD]">Topic Improvement Ledger</h2>
            <div className="mt-4 space-y-3">
              {comparisons.map((c) => (
                <div
                  key={c.topic}
                  className="rounded-xl border border-[#296B8C] bg-[#184965] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F4FCFD]">{c.topic}</span>
                    {c.improvement_pp !== null ? (
                      <Badge tone={c.improvement_pp > 0 ? 'mint' : 'coral'}>
                        <TrendingUp className="h-3 w-3" />
                        {c.improvement_pp >= 0 ? '+' : ''}
                        {c.improvement_pp} pp
                      </Badge>
                    ) : (
                      <Badge tone="neutral">Awaiting pair</Badge>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[#B5EBF2]">
                    <div>
                      Initial:{' '}
                      <strong className="text-[#F4FCFD]">
                        {c.initial_score !== null ? `${c.initial_score}/${c.initial_total} (${c.initial_percentage}%)` : '—'}
                      </strong>
                    </div>
                    <div>
                      Recovery:{' '}
                      <strong className="text-[#F4FCFD]">
                        {c.recovery_score !== null ? `${c.recovery_score}/${c.recovery_total} (${c.recovery_percentage}%)` : '—'}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Remaining Learning Gaps */}
      <Card>
        <h2 className="text-base font-semibold text-[#F4FCFD]">Remaining Learning Gaps</h2>
        <p className="text-xs text-[#B5EBF2]">
          Topics still marked active, validated, or refined until verified at ≥80% recovery mastery.
        </p>
        <div className="mt-4 space-y-2.5">
          {remainingGaps.length === 0 ? (
            <p className="rounded-xl bg-[#64DBE8]/15 p-4 text-xs font-medium text-[#64DBE8]">
              All flagged learning gaps for this exam have been verified and resolved!
            </p>
          ) : (
            remainingGaps.map((g) => (
              <div
                key={g.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[#296B8C] bg-[#184965] p-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#F4FCFD]">{g.topic}</span>
                    <EvidenceBadge level={g.confidence_level} />
                  </div>
                  <p className="mt-0.5 text-xs text-[#B5EBF2]">{g.suspected_cause}</p>
                </div>
                <Link
                  to={`/student/recovery-test?topic=${encodeURIComponent(g.topic)}`}
                  className="text-xs font-semibold text-[#F4FCFD] hover:underline"
                >
                  Verify Topic →
                </Link>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  )
}
