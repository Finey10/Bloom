import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Lightbulb } from 'lucide-react'
import { FacultyFilterBar } from '../../components/dashboard/FacultyFilterBar'
import { Badge, Card, EmptyState, LoadingPanel } from '../../components/ui/Primitives'
import { useFacultyData } from '../../hooks/useFacultyData'

const PIE_COLORS = ['#FF5A0A', '#64DBE8', '#F4FCFD', '#FF8F57', '#1FA7B8']

export function RootCauseIntelligencePage() {
  const { filters, setFilters, analytics, loading } = useFacultyData()

  if (loading) return <LoadingPanel label="Analyzing class-wide root causes..." />
  if (!analytics?.has_data || !analytics.charts) {
    return (
      <EmptyState
        title="No root-cause intelligence yet"
        description="Upload exam marks to inspect suspected learning gap distributions and misconception hotspots."
      />
    )
  }

  const { charts, actionable_suggestions } = analytics

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">Root-Cause Intelligence</h1>
        <p className="mt-1 text-sm text-[#CBEFF4]">
          Distribution of suspected learning gaps across the class and confidence-vs-marks mismatch alerts.
        </p>
      </div>

      <FacultyFilterBar filters={filters} setFilters={setFilters} analytics={analytics} />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <h2 className="text-base font-semibold text-[#F4FCFD]">Suspected Learning Gap Distribution</h2>
          <p className="text-xs text-[#B5EBF2]">Share of diagnosed causes across student-topic records</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.suspected_gap_distribution}
                  dataKey="count"
                  nameKey="cause"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {charts.suspected_gap_distribution.map((entry, idx) => (
                    <Cell key={entry.cause} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-2">
            {charts.suspected_gap_distribution.map((item, idx) => (
              <div key={item.cause} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="text-[#F4FCFD]">{item.cause}</span>
                </div>
                <span className="font-semibold text-[#B5EBF2]">
                  {item.count} ({item.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <h2 className="text-base font-semibold text-[#F4FCFD]">
            Misconception Hotspots (Confident Tag + Low Score)
          </h2>
          <p className="text-xs text-[#B5EBF2]">
            Questions where students felt confident yet lost ≥30% of marks
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.question_wise_difficulty} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#215875" vertical={false} />
                <XAxis dataKey="question_id" tick={{ fill: '#CBEFF4', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
                <Bar
                  dataKey="confident_misconceptions"
                  name="Confident-but-Lost Students"
                  fill="#FF5A0A"
                  radius={[8, 8, 0, 0]}
                  barSize={30}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Teaching Suggestions */}
      <Card className="bg-[#174A66]/90">
        <div className="flex items-start gap-3">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-[#F4FCFD]" />
          <div>
            <h2 className="text-sm font-semibold text-[#F4FCFD]">Recommended Faculty Actions</h2>
            <div className="mt-2 space-y-1.5 text-xs text-[#F4FCFD]">
              {actionable_suggestions.length === 0 ? (
                <p>Class metrics look balanced across all evaluated units.</p>
              ) : (
                actionable_suggestions.map((s) => <p key={s}>• {s}</p>)
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Detailed Question Table */}
      <Card>
        <h2 className="text-base font-semibold text-[#F4FCFD]">Question-by-Question Evidence Table</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#296B8C] text-[#B5EBF2]">
                <th className="py-2.5 pr-4 font-medium">Question</th>
                <th className="py-2.5 pr-4 font-medium">Unit · Topic</th>
                <th className="py-2.5 pr-4 font-medium">Class Avg</th>
                <th className="py-2.5 pr-4 font-medium">Loss Rate</th>
                <th className="py-2.5 font-medium">Confident Mismatch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#215875]">
              {charts.question_wise_difficulty.map((q) => (
                <tr key={q.question_id}>
                  <td className="py-3 pr-4 font-semibold text-[#F4FCFD]">{q.question_id}</td>
                  <td className="py-3 pr-4 text-[#F4FCFD]">
                    {q.unit} · {q.topic}
                  </td>
                  <td className="py-3 pr-4">
                    {q.average_marks}/{q.max_marks} ({q.average_percentage}%)
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={q.loss_rate >= 50 ? 'coral' : 'neutral'}>{q.loss_rate}%</Badge>
                  </td>
                  <td className="py-3">
                    {q.confident_misconceptions > 0 ? (
                      <Badge tone="lavender">{q.confident_misconceptions} student(s)</Badge>
                    ) : (
                      <span className="text-[#B5EBF2]">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
