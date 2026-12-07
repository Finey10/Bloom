import { useState } from 'react'
import { Search } from 'lucide-react'
import { FacultyFilterBar } from '../../components/dashboard/FacultyFilterBar'
import { Badge, Card, EmptyState, LoadingPanel } from '../../components/ui/Primitives'
import { useFacultyData } from '../../hooks/useFacultyData'

export function StudentMonitoringPage() {
  const { filters, setFilters, analytics, monitoring, loading } = useFacultyData()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')

  if (loading) return <LoadingPanel label="Loading supportive student monitoring..." />
  if (!analytics?.has_data) {
    return (
      <EmptyState
        title="No student records available"
        description="Upload a CIE marks Excel file to view student check-in priorities."
      />
    )
  }

  const filtered = monitoring.filter((r) => {
    const matchesSearch =
      !search.trim() ||
      r.student_id.toLowerCase().includes(search.toLowerCase()) ||
      r.student_name.toLowerCase().includes(search.toLowerCase()) ||
      r.weakest_topic.toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'All' || r.recovery_status === statusFilter
    return matchesSearch && matchesStatus
  })

  const statusTone = (status: string) => {
    if (status === 'Needs check-in') return 'coral'
    if (status === 'In recovery') return 'lavender'
    if (status === 'Recovered') return 'mint'
    return 'neutral'
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#64DBE8]">Student Monitoring</h1>
          <p className="mt-1 text-sm text-[#CBEFF4]">
            Supportive early-intervention view identifying learners who may benefit from a check-in.
          </p>
        </div>
        {analytics.hod_anonymized && <Badge tone="mint">HOD Anonymized View Active</Badge>}
      </div>

      <FacultyFilterBar filters={filters} setFilters={setFilters} analytics={analytics} />

      <Card>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#B5EBF2]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student ID, name, or topic..."
              className="w-full rounded-xl border border-[#296B8C] bg-[#184965] py-2 pl-9 pr-3 text-xs text-[#F4FCFD] focus:border-[#FF5A0A] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['All', 'Needs check-in', 'In recovery', 'On track', 'Recovered'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  statusFilter === st
                    ? 'border-[#FF5A0A] bg-[#FF5A0A] text-white'
                    : 'border-[#296B8C] bg-[#184965] text-[#F4FCFD] hover:bg-[#184965]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#296B8C] text-[#B5EBF2]">
                <th className="py-2.5 pr-4 font-medium">Student ID</th>
                <th className="py-2.5 pr-4 font-medium">Student Name</th>
                <th className="py-2.5 pr-4 font-medium">Total Marks</th>
                <th className="py-2.5 pr-4 font-medium">Priority Topic</th>
                <th className="py-2.5 pr-4 font-medium">Probable Cause</th>
                <th className="py-2.5 pr-4 font-medium">Support Status</th>
                <th className="py-2.5 font-medium">Latest Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#215875]">
              {filtered.map((row) => (
                <tr key={row.student_id}>
                  <td className="py-3 pr-4 font-semibold text-[#F4FCFD]">{row.student_id}</td>
                  <td className="py-3 pr-4 font-medium text-[#F4FCFD]">{row.student_name}</td>
                  <td className="py-3 pr-4">
                    {row.total_marks}/{row.max_marks} ({row.percentage}%)
                  </td>
                  <td className="py-3 pr-4 text-[#F4FCFD]">{row.weakest_topic}</td>
                  <td className="py-3 pr-4 max-w-[220px] text-[#B5EBF2]">{row.suspected_cause}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={statusTone(row.recovery_status)}>{row.recovery_status}</Badge>
                  </td>
                  <td className="py-3 text-[#F4FCFD]">{row.latest_progress}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="py-6 text-center text-xs text-[#B5EBF2]">No matching student records found.</p>
          )}
        </div>
      </Card>
    </div>
  )
}
