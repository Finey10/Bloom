import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileSpreadsheet,
  Lightbulb,
  TrendingUp,
  Users,
} from 'lucide-react'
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
import { Badge, Card, EmptyState, LoadingPanel, StatCard } from '../../components/ui/Primitives'
import { useFacultyData } from '../../hooks/useFacultyData'

export function FacultyOverviewPage() {
  const { filters, setFilters, analytics, loading, error } = useFacultyData()

  if (loading) return <LoadingPanel label="Loading Academic Intelligence..." />
  if (error) {
    return <EmptyState title="Unable to load faculty analytics" description={error} />
  }

  if (!analytics || !analytics.has_data || !analytics.metrics || !analytics.charts || !analytics.selected_exam) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">Academic Intelligence</h1>
            <p className="mt-1 text-sm text-[#CBEFF4]">Class-wide marks loss and recovery diagnostics</p>
          </div>
          <Link
            to="/faculty/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A0A] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <FileSpreadsheet className="h-4 w-4" /> Upload CIE Results
          </Link>
        </div>
        <EmptyState
          title="No exam datasets uploaded yet"
          description="Upload a CIE marks Excel workbook to automatically generate unit loss distributions, root-cause intelligence, and student check-in recommendations."
          action={
            <Link
              to="/faculty/upload"
              className="rounded-xl bg-[#FF5A0A] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Go to Upload Results
            </Link>
          }
        />
      </div>
    )
  }

  const { metrics, charts, selected_exam, actionable_suggestions, hod_anonymized } = analytics

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">Academic Intelligence</h1>
            {selected_exam.is_synthetic_demo && <Badge tone="lavender">Synthetic Demo Dataset</Badge>}
            {hod_anonymized && <Badge tone="mint">HOD Anonymized Aggregates</Badge>}
          </div>
          <p className="mt-1 text-sm text-[#CBEFF4]">
            {selected_exam.exam_name} · {selected_exam.subject} · {selected_exam.class_name}
          </p>
        </div>

        <Link
          to="/faculty/upload"
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A0A] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#E04C05]"
        >
          <FileSpreadsheet className="h-4 w-4" /> Upload CIE Results
        </Link>
      </div>

      <FacultyFilterBar filters={filters} setFilters={setFilters} analytics={analytics} />

      {/* 6 Required Top Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Students"
          value={metrics.total_students}
          subtext={selected_exam.class_name}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Average Marks"
          value={`${metrics.average_marks} / ${metrics.max_marks}`}
          subtext={`${metrics.average_percentage}% class mean`}
          tone="mint"
          icon={<Award className="h-4 w-4" />}
        />
        <StatCard
          label="Class Pass %"
          value={`${metrics.class_pass_percentage}%`}
          subtext="≥40% threshold"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard
          label="Most Difficult Unit"
          value={metrics.most_difficult_unit}
          subtext="Highest share of class loss"
          tone="coral"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          label="Needs Check-Ins"
          value={metrics.students_requiring_checkins}
          subtext="Supportive follow-up list"
          tone="lavender"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Recovery Rate"
          value={`${metrics.recovery_completion_rate}%`}
          subtext={`${metrics.total_recovery_plans} active plan(s)`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      {/* Actionable Faculty Suggestions */}
      {actionable_suggestions.length > 0 && (
        <Card className="border-[#64DBE8]/45 bg-[#174A66]/92">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF5A0A] text-white">
              <Lightbulb className="h-4 w-4" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-[#F4FCFD]">Actionable Teaching Intelligence</h2>
              <ul className="space-y-1 text-xs text-[#F4FCFD]">
                {actionable_suggestions.map((s) => (
                  <li key={s}>• {s}</li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      {/* Primary Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F4FCFD]">Marks Lost by Unit (% of Class Total)</h2>
              <p className="text-xs text-[#B5EBF2]">Outlier units highlighted for targeted re-teaching</p>
            </div>
            <Badge tone="coral">{metrics.most_difficult_unit} Outlier</Badge>
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.marks_lost_by_unit}
                layout="vertical"
                margin={{ top: 6, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#215875" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} />
                <YAxis type="category" dataKey="unit" tick={{ fill: '#CBEFF4', fontSize: 12 }} width={64} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
                <Bar dataKey="share_percentage" name="Share of Class Loss %" radius={[0, 8, 8, 0]} barSize={24}>
                  {charts.marks_lost_by_unit.map((entry) => (
                    <Cell key={entry.unit} fill={entry.is_outlier ? '#FF5A0A' : '#64DBE8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F4FCFD]">Unit-Wise Average Score (%)</h2>
              <p className="text-xs text-[#B5EBF2]">Computed live from uploaded question marks</p>
            </div>
            <Link to="/faculty/analytics" className="text-xs font-semibold text-[#F4FCFD] hover:underline">
              Full Analytics →
            </Link>
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.unit_wise_average_marks} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#215875" vertical={false} />
                <XAxis dataKey="unit" tick={{ fill: '#CBEFF4', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#B5EBF2', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #64DBE8', backgroundColor: '#12384E', color: '#F4FCFD', fontSize: '12px' }} />
                <Bar dataKey="average_percentage" name="Class Avg %" fill="#FF5A0A" radius={[8, 8, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  )
}
