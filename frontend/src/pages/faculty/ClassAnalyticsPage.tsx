import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { FacultyFilterBar } from '../../components/dashboard/FacultyFilterBar'
import { Badge, Card, EmptyState, LoadingPanel } from '../../components/ui/Primitives'
import { useFacultyData } from '../../hooks/useFacultyData'

export function ClassAnalyticsPage() {
  const { filters, setFilters, analytics, loading } = useFacultyData()

  if (loading) return <LoadingPanel label="Computing unit & question analytics..." />
  if (!analytics?.has_data || !analytics.charts) {
    return (
      <EmptyState
        title="No class analytics available"
        description="Upload a CIE marks Excel file to view unit averages, question difficulty, and topic heatmaps."
      />
    )
  }

  const { charts } = analytics

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">Class Analytics</h1>
        <p className="mt-1 text-sm text-[#CBEFF4]">
          Unit-wise scores, question-level difficulty, and topic mark-loss heatmap.
        </p>
      </div>

      <FacultyFilterBar filters={filters} setFilters={setFilters} analytics={analytics} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-[#F4FCFD]">Unit-Wise Average Marks (%)</h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.unit_wise_average_marks} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#215875" vertical={false} />
                <XAxis dataKey="unit" tick={{ fill: '#CBEFF4', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
                <Bar dataKey="average_percentage" name="Avg %" fill="#FF5A0A" radius={[8, 8, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-[#F4FCFD]">Marks Lost by Unit (% Share)</h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.marks_lost_by_unit} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#215875" vertical={false} />
                <XAxis dataKey="unit" tick={{ fill: '#CBEFF4', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
                <Bar dataKey="share_percentage" name="Loss Share %" radius={[8, 8, 0, 0]} barSize={36}>
                  {charts.marks_lost_by_unit.map((entry) => (
                    <Cell key={entry.unit} fill={entry.is_outlier ? '#FF5A0A' : '#64DBE8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Question-wise Difficulty */}
      <Card>
        <h2 className="text-base font-semibold text-[#F4FCFD]">Question-Wise Difficulty (Loss Rate %)</h2>
        <p className="text-xs text-[#B5EBF2]">
          Higher loss rate indicates class-wide struggle or unclear prompt framing.
        </p>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.question_wise_difficulty} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#215875" vertical={false} />
              <XAxis dataKey="question_id" tick={{ fill: '#CBEFF4', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
              <Bar dataKey="loss_rate" name="Loss Rate %" fill="#FF5A0A" radius={[8, 8, 0, 0]} barSize={30} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Topic Performance Heatmap */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F4FCFD]">Class Topic Performance Heatmap</h2>
            <p className="text-xs text-[#B5EBF2]">Sorted from highest class marks loss to lowest</p>
          </div>
          <Badge tone="neutral">{charts.topic_heatmap.length} topics</Badge>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {charts.topic_heatmap.map((t) => {
            const severity =
              t.loss_percentage >= 55
                ? 'border-[#FF5A0A]/60 bg-[#FF5A0A]/15'
                : t.loss_percentage >= 35
                  ? 'border-[#64DBE8]/55 bg-[#64DBE8]/12'
                  : 'border-[#296B8C] bg-[#184965]/90'
            return (
              <div key={t.topic} className={`rounded-2xl border p-4 ${severity}`}>
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#B5EBF2]">
                  <span>{t.unit}</span>
                  <span>{t.loss_percentage}% lost</span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-[#F4FCFD]">{t.topic}</h3>
                <div className="mt-3 flex items-center justify-between text-xs text-[#F4FCFD]">
                  <span>Avg: {t.average_percentage}%</span>
                  <span>-{t.total_marks_lost} pts</span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#B5EBF2]">
                  Top tag: <strong className="text-[#F4FCFD]">{t.dominant_reflection}</strong>
                </p>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
