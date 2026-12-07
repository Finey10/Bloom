import type {
  ExamItem,
  FacultyAnalyticsResponse,
  GeneratedAssessment,
  QuizSubmissionResult,
  RecoveryPlanItem,
  ReflectionType,
  StudentDashboardData,
  StudentMonitoringRow,
  StudentSummary,
} from '../types/bloom'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init)
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const body = await res.json()
      if (body?.detail?.errors && Array.isArray(body.detail.errors)) {
        message = body.detail.errors.join(' ')
      } else if (typeof body?.detail === 'string') {
        message = body.detail
      } else if (body?.message) {
        message = body.message
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}

export const api = {
  health: () =>
    request<{
      status: string
      app: string
      ai_provider: string
      ai_configured: boolean
      gemini_configured: boolean
    }>('/health'),

  listStudents: () => request<{ students: StudentSummary[] }>('/students'),

  getStudentDashboard: (studentId: string, examId?: number) =>
    request<StudentDashboardData>(
      `/students/${encodeURIComponent(studentId)}/dashboard${examId ? `?exam_id=${examId}` : ''}`,
    ),

  submitReflections: (
    studentId: string,
    examId: number,
    reflections: { question_id: number; reflection_type: ReflectionType; optional_comment?: string }[],
  ) =>
    request<{ message: string; reflections_saved: number; diagnostics_count: number }>(
      `/students/${encodeURIComponent(studentId)}/reflections`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam_id: examId, reflections }),
      },
    ),

  generateDiagnosticAssessment: (studentId: string, topic: string, examId?: number, diagnosticId?: number) =>
    request<GeneratedAssessment>('/assessments/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_id: studentId,
        topic,
        exam_id: examId,
        diagnostic_id: diagnosticId,
        quiz_type: 'diagnostic',
      }),
    }),

  submitAssessment: (quizId: number, answers: { question_uid: string; selected_option: number }[]) =>
    request<QuizSubmissionResult>(`/assessments/${quizId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers }),
    }),

  getAssessmentResults: (quizId: number) =>
    request<QuizSubmissionResult & { status: string }>(`/assessments/${quizId}/results`),

  generateRecoveryPlan: (studentId: string, topic: string, diagnosticId?: number) =>
    request<RecoveryPlanItem>('/recovery-plans/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: studentId, topic, diagnostic_id: diagnosticId }),
    }),

  toggleRecoveryTask: (taskId: number, isCompleted: boolean) =>
    request<{ task_id: number; is_completed: boolean; plan: RecoveryPlanItem }>(
      `/recovery-tasks/${taskId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_completed: isCompleted }),
      },
    ),

  generateRecoveryTest: (studentId: string, topic: string, examId?: number, diagnosticId?: number) =>
    request<GeneratedAssessment>('/recovery-tests/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_id: studentId,
        topic,
        exam_id: examId,
        diagnostic_id: diagnosticId,
      }),
    }),

  submitRecoveryTest: (testId: number, answers: { question_uid: string; selected_option: number }[]) =>
    request<QuizSubmissionResult>(`/recovery-tests/${testId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers }),
    }),

  listExams: () => request<{ exams: ExamItem[] }>('/exams'),

  uploadExamExcel: async (file: File, subject: string) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('subject', subject)
    const res = await fetch(`${API_BASE}/exams/upload`, {
      method: 'POST',
      body: formData,
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      const errs = body?.detail?.errors
      throw new Error(Array.isArray(errs) ? errs.join('\n') : body?.detail || 'Upload failed')
    }
    return body as {
      message: string
      exam_ids: number[]
      rows_processed: number
      students_count: number
      diagnostics_generated: number
    }
  },

  resetDemoData: () => request<{ message: string }>('/demo/reset', { method: 'POST' }),

  loadIatPatternDemo: () =>
    request<{ message: string; exam_id: number }>('/demo/load-iat-pattern', { method: 'POST' }),

  getSampleTemplateUrl: () => `${API_BASE}/demo/sample-template`,

  getFacultyAnalytics: (params: {
    exam_id?: number
    class_name?: string
    subject?: string
    unit?: string
    topic?: string
    hod_anonymized?: boolean
  }) => {
    const qs = new URLSearchParams()
    if (params.exam_id) qs.set('exam_id', String(params.exam_id))
    if (params.class_name && params.class_name !== 'All') qs.set('class_name', params.class_name)
    if (params.subject && params.subject !== 'All') qs.set('subject', params.subject)
    if (params.unit && params.unit !== 'All') qs.set('unit', params.unit)
    if (params.topic && params.topic !== 'All') qs.set('topic', params.topic)
    if (params.hod_anonymized) qs.set('hod_anonymized', 'true')
    const query = qs.toString()
    return request<FacultyAnalyticsResponse>(`/faculty/analytics${query ? `?${query}` : ''}`)
  },

  getStudentMonitoring: (params: {
    exam_id?: number
    class_name?: string
    subject?: string
    unit?: string
    topic?: string
    hod_anonymized?: boolean
  }) => {
    const qs = new URLSearchParams()
    if (params.exam_id) qs.set('exam_id', String(params.exam_id))
    if (params.class_name && params.class_name !== 'All') qs.set('class_name', params.class_name)
    if (params.subject && params.subject !== 'All') qs.set('subject', params.subject)
    if (params.unit && params.unit !== 'All') qs.set('unit', params.unit)
    if (params.topic && params.topic !== 'All') qs.set('topic', params.topic)
    if (params.hod_anonymized) qs.set('hod_anonymized', 'true')
    const query = qs.toString()
    return request<{ rows: StudentMonitoringRow[]; hod_anonymized: boolean }>(
      `/faculty/student-monitoring${query ? `?${query}` : ''}`,
    )
  },
}
