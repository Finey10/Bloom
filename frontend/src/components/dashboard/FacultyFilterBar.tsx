import type { Dispatch, SetStateAction } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useDemo } from '../../hooks/DemoContext'
import type { FacultyFilters } from '../../hooks/useFacultyData'
import type { FacultyAnalyticsResponse } from '../../types/bloom'

export function FacultyFilterBar({
  filters,
  setFilters,
  analytics,
}: {
  filters: FacultyFilters
  setFilters: Dispatch<SetStateAction<FacultyFilters>>
  analytics: FacultyAnalyticsResponse | null
}) {
  const { hodAnonymized, setHodAnonymized } = useDemo()
  const avail = analytics?.available_filters
  if (!avail || avail.exams.length === 0) return null

  return (
    <div className="bloom-card flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-[190px] flex-1">
        <label className="block text-[11px] font-medium text-[#7E8981]">Exam</label>
        <select
          value={filters.exam_id || analytics?.selected_exam?.id || ''}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              exam_id: e.target.value ? Number(e.target.value) : undefined,
              unit: 'All',
              topic: 'All',
            }))
          }
          className="mt-1 w-full rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-2.5 py-1.5 text-xs font-medium text-[#26352D]"
        >
          {avail.exams.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.label}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[130px]">
        <label className="block text-[11px] font-medium text-[#7E8981]">Class</label>
        <select
          value={filters.class_name}
          onChange={(e) => setFilters((prev) => ({ ...prev, class_name: e.target.value, exam_id: undefined }))}
          className="mt-1 w-full rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-2.5 py-1.5 text-xs font-medium text-[#26352D]"
        >
          <option value="All">All Classes</option>
          {avail.classes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[130px]">
        <label className="block text-[11px] font-medium text-[#7E8981]">Subject</label>
        <select
          value={filters.subject}
          onChange={(e) => setFilters((prev) => ({ ...prev, subject: e.target.value, exam_id: undefined }))}
          className="mt-1 w-full rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-2.5 py-1.5 text-xs font-medium text-[#26352D]"
        >
          <option value="All">All Subjects</option>
          {avail.subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[115px]">
        <label className="block text-[11px] font-medium text-[#7E8981]">Unit</label>
        <select
          value={filters.unit}
          onChange={(e) => setFilters((prev) => ({ ...prev, unit: e.target.value }))}
          className="mt-1 w-full rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-2.5 py-1.5 text-xs font-medium text-[#26352D]"
        >
          <option value="All">All Units</option>
          {avail.units.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-[150px]">
        <label className="block text-[11px] font-medium text-[#7E8981]">Topic</label>
        <select
          value={filters.topic}
          onChange={(e) => setFilters((prev) => ({ ...prev, topic: e.target.value }))}
          className="mt-1 w-full rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-2.5 py-1.5 text-xs font-medium text-[#26352D]"
        >
          <option value="All">All Topics</option>
          {avail.topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div className="pt-4">
        <button
          type="button"
          onClick={() => setHodAnonymized(!hodAnonymized)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            hodAnonymized
              ? 'border-[#243B32] bg-[#E7F0E7] text-[#243B32]'
              : 'border-[#DCE2DA] bg-white text-[#7E8981] hover:text-[#26352D]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {hodAnonymized ? 'HOD Anonymized' : 'Faculty View'}
        </button>
      </div>
    </div>
  )
}
