import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { FacultyFilterBar } from '../../components/dashboard/FacultyFilterBar'
import { Badge, Card, EmptyState, LoadingPanel, StatCard } from '../../components/ui/Primitives'
import { useFacultyData } from '../../hooks/useFacultyData'

export function RecoveryTrackingPage() {
  const { filters, setFilters, analytics, monitoring, loading } = useFacultyData()

  if (loading) return <LoadingPanel label="Loading recovery verification analytics..." />
  if (!analytics?.has_data || !analytics.charts || !analytics.metrics) {
    return (
      <EmptyState
        title="No recovery tracking data yet"
        description="Once students take diagnostic quizzes, start recovery plans, and complete recovery assessments, class progress appears here."
      />
    )
  }

  const { charts, metrics } = analytics
  const activeLearners = monitoring.filter(
    (m) => m.recovery_status === 'In recovery' || m.recovery_status === 'Recovered',
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">Recovery Tracking</h1>
        <p className="mt-1 text-sm text-[#CBEFF4]">
          Live class-wide progression from check-in alerts to verified mastery.
        </p>
      </div>

      <FacultyFilterBar filters={filters} setFilters={setFilters} analytics={analytics} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Students Requiring Check-Ins"
          value={metrics.students_requiring_checkins}
          subtext={`Out of ${metrics.total_students} evaluated`}
          tone="coral"
        />
        <StatCard
          label="Active Recovery Plans"
          value={metrics.total_recovery_plans}
          subtext="Personalized 4-day plans started"
          tone="lavender"
        />
        <StatCard
          label="Plan Completion Rate"
          value={`${metrics.recovery_completion_rate}%`}
          subtext="Measured from completed task checklists"
          tone="mint"
        />
      </div>

      <Card>
        <h2 className="text-base font-semibold text-[#F4FCFD]">Student Recovery Pipeline</h2>
        <p className="text-xs text-[#B5EBF2]">
          Counts update automatically as students complete quizzes, tasks, and verification tests.
        </p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.student_recovery_progress} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#215875" vertical={false} />
              <XAxis dataKey="stage" tick={{ fill: '#CBEFF4', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
              <Bar dataKey="count" name="Students" fill="#FF5A0A" radius={[8, 8, 0, 0]} barSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F4FCFD]">Learners Currently in Recovery or Verified</h2>
            <p className="text-xs text-[#B5EBF2]">
              Reflects real task checklists and post-recovery verification tests
            </p>
          </div>
          <Badge tone="neutral">{activeLearners.length} student(s)</Badge>
        </div>

        {activeLearners.length === 0 ? (
          <p className="mt-4 rounded-xl bg-[#184965] p-4 text-xs text-[#B5EBF2]">
            No students have started a recovery plan yet. Switch to the Student Portal (e.g. S001) to demonstrate generating a plan, checking tasks, and verifying recovery!
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {activeLearners.map((s) => (
              <div
                key={s.student_id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[#296B8C] bg-[#184965] p-3.5 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="font-semibold text-[#F4FCFD]">{s.student_id}</span> ·{' '}
                  <span className="font-medium text-[#F4FCFD]">{s.student_name}</span>
                  <p className="mt-0.5 text-[#B5EBF2]">Focus topic: {s.weakest_topic}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[#F4FCFD]">{s.latest_progress}</span>
                  <Badge tone={s.recovery_status === 'Recovered' ? 'mint' : 'lavender'}>
                    {s.recovery_status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
