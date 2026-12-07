import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  UploadCloud,
} from 'lucide-react'
import { Badge, Card } from '../../components/ui/Primitives'
import { useToast } from '../../components/ui/ToastProvider'
import { useDemo } from '../../hooks/DemoContext'
import { api } from '../../services/api'
import type { ExamItem } from '../../types/bloom'

export function UploadResultsPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { refreshStudents } = useDemo()

  const [subject, setSubject] = useState('Operating Systems')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [loadingIat, setLoadingIat] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)
  const [exams, setExams] = useState<ExamItem[]>([])

  const loadExams = async () => {
    try {
      const res = await api.listExams()
      setExams(res.exams)
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadExams()
  }, [])

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      notify('Choose a workbook first', 'Select an .xlsx or .xls marks sheet.', 'info')
      return
    }
    setUploading(true)
    setUploadError(null)
    setUploadSuccess(null)
    try {
      const res = await api.uploadExamExcel(file, subject)
      const summary = `Imported ${res.rows_processed} rows across ${res.students_count} student(s) and generated ${res.diagnostics_generated} diagnostic record(s).`
      setUploadSuccess(summary)
      notify('Excel processed successfully', summary, 'success')
      await refreshStudents()
      await loadExams()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Validation failed'
      setUploadError(msg)
      notify('Excel validation failed', 'See highlighted row/column errors.', 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleResetDemo = async () => {
    setResetting(true)
    try {
      await api.resetDemoData()
      notify('Demo data restored', 'Synthetic 18-student OS CIE-1 dataset reset cleanly.', 'success')
      await refreshStudents()
      await loadExams()
    } catch (err) {
      notify('Reset failed', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setResetting(false)
    }
  }

  const handleLoadIatDemo = async () => {
    setLoadingIat(true)
    try {
      const res = await api.loadIatPatternDemo()
      notify('IAT-2 Choice Pattern loaded', res.message, 'success')
      await refreshStudents()
      await loadExams()
    } catch (err) {
      notify('Could not load IAT-2 demo', err instanceof Error ? err.message : 'Error', 'error')
    } finally {
      setLoadingIat(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#243B32]">Upload CIE Results</h1>
          <p className="mt-1 text-sm text-[#7E8981]">
            Upload existing question-wise CIE marks Excel workbooks—no answer scripts or manual re-entry needed.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={api.getSampleTemplateUrl()}
            download="bloom_demo_marks.xlsx"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2DA] bg-white px-3.5 py-2 text-xs font-semibold text-[#243B32] hover:bg-[#E7F0E7]/60"
          >
            <Download className="h-3.5 w-3.5" /> Download Sample Template
          </a>
          <button
            type="button"
            disabled={loadingIat}
            onClick={handleLoadIatDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#243B32]/25 bg-[#E7F0E7] px-3.5 py-2 text-xs font-semibold text-[#243B32] hover:bg-[#D8E8D8] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {loadingIat ? 'Loading IAT-2...' : 'Load IAT-2 Choice Pattern'}
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2DA] bg-white px-3.5 py-2 text-xs font-semibold text-[#26352D] hover:bg-[#F7F8F4] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
            Reset Demo Data
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload Form */}
        <Card className="lg:col-span-7">
          <form onSubmit={handleUpload} className="space-y-5">
            <div>
              <label htmlFor="subject-input" className="block text-xs font-semibold text-[#26352D]">
                Subject Name (used if not specified in workbook)
              </label>
              <input
                id="subject-input"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-3.5 py-2 text-sm text-[#26352D] focus:border-[#243B32] focus:outline-none"
                placeholder="e.g., Operating Systems"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#26352D]">
                CIE Marks Excel File (.xlsx / .xls)
              </label>
              <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD3C9] bg-[#F7F8F4] p-8 text-center transition hover:border-[#243B32]">
                <UploadCloud className="h-8 w-8 text-[#243B32]" />
                <span className="mt-2 text-sm font-medium text-[#26352D]">
                  {file ? file.name : 'Click to select an Excel workbook'}
                </span>
                <span className="mt-1 text-xs text-[#7E8981]">
                  Supports question-wise Marks worksheet (.xlsx / .xls)
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            {uploadError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#E9A28F] bg-[#FBEAE5] p-3.5 text-xs text-[#9A422C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="whitespace-pre-line">{uploadError}</div>
              </div>
            )}

            {uploadSuccess && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#CBE0CB] bg-[#E7F0E7] p-3.5 text-xs text-[#243B32]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{uploadSuccess}</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/faculty/overview')}
                  className="shrink-0 font-semibold underline"
                >
                  View Dashboard →
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#243B32] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1B2D26] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {uploading ? 'Validating & Running Diagnostics...' : 'Upload & Analyze Workbook'}
            </button>
          </form>
        </Card>

        {/* Schema Guide */}
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#26352D]">Expected Excel Schema</h2>
          <p className="text-xs text-[#7E8981]">
            One row represents one student&apos;s marks for one question. Invalid numbers, marks exceeding
            <code className="mx-1 rounded bg-[#F7F8F4] px-1">max_marks</code>, or duplicate records are rejected with row errors.
          </p>

          <div className="rounded-xl bg-[#F7F8F4] p-3.5">
            <p className="text-xs font-semibold text-[#243B32]">Mandatory Marks Columns</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                'student_id',
                'student_name',
                'class_name',
                'exam_name',
                'question_id',
                'question_text',
                'unit',
                'topic',
                'max_marks',
                'marks_obtained',
              ].map((col) => (
                <code key={col} className="rounded-lg border border-[#DCE2DA] bg-white px-2 py-0.5 text-[11px]">
                  {col}
                </code>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Stored Exams List */}
      <Card>
        <h2 className="text-base font-semibold text-[#26352D]">Uploaded Exams in Database</h2>
        <p className="text-xs text-[#7E8981]">
          Multiple exam workbooks are stored independently without overwriting unrelated historical records.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5EAE4] text-[#7E8981]">
                <th className="py-2.5 pr-4 font-medium">Exam</th>
                <th className="py-2.5 pr-4 font-medium">Subject</th>
                <th className="py-2.5 pr-4 font-medium">Class</th>
                <th className="py-2.5 pr-4 font-medium">Students</th>
                <th className="py-2.5 pr-4 font-medium">Questions</th>
                <th className="py-2.5 pr-4 font-medium">Class Avg</th>
                <th className="py-2.5 font-medium">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFEA]">
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td className="py-3 pr-4 font-semibold text-[#26352D]">{ex.exam_name}</td>
                  <td className="py-3 pr-4 text-[#4D5951]">{ex.subject}</td>
                  <td className="py-3 pr-4 text-[#4D5951]">{ex.class_name}</td>
                  <td className="py-3 pr-4">{ex.student_count}</td>
                  <td className="py-3 pr-4">{ex.question_count}</td>
                  <td className="py-3 pr-4 font-medium">{ex.average_percentage}%</td>
                  <td className="py-3">
                    <Badge tone={ex.is_synthetic_demo ? 'lavender' : 'mint'}>
                      {ex.is_synthetic_demo ? 'Synthetic Demo' : 'Uploaded'}
                    </Badge>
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
