export type RoleMode = 'student' | 'faculty'

export type ReflectionType =
  | 'Confident'
  | 'Unsure'
  | 'Ran out of time'
  | 'Could not recall the concept'
  | 'Not attempted (Choice)'

export interface ChoiceRule {
  questions_per_unit: number
  allowed_combinations: string[][]
  instruction: string
}

export interface StudentSummary {
  id: number
  student_id: string
  name: string
  class_name: string
}

export interface ExamItem {
  id: number
  exam_name: string
  subject: string
  class_name: string
  exam_date?: string | null
  is_synthetic_demo: boolean
  choice_rule?: ChoiceRule | null
  student_count?: number
  question_count?: number
  total_max_marks?: number
  average_percentage?: number
}

export interface StudentQuestionRow {
  question_db_id: number
  question_id: string
  question_text: string
  unit: string
  topic: string
  bloom_level?: string | null
  marks_obtained: number
  max_marks: number
  marks_lost: number
  percentage: number
  reflection_type: ReflectionType | null
  optional_comment: string | null
}

export interface UnitPerformance {
  unit: string
  marks_obtained: number
  max_marks: number
  marks_lost: number
  percentage: number
}

export interface DiagnosticItem {
  id: number
  exam_id: number
  unit: string
  topic: string
  suspected_cause: string
  evidence: string
  reflection_evidence: string | null
  class_evidence: string | null
  confidence_level: 'Strong evidence' | 'Moderate evidence' | 'Limited evidence'
  marks_lost: number
  recommended_action: string
  status: 'active' | 'validated' | 'refined' | 'resolved'
  created_at: string
}

export interface RecoveryTaskItem {
  id: number
  title: string
  description: string
  day_number: number
  estimated_duration: string
  is_completed: boolean
}

export interface RecoveryPlanItem {
  id: number
  diagnostic_id: number | null
  topic: string
  title: string
  description: string
  recommended_resources: string[]
  status: 'in_progress' | 'completed'
  completed_tasks: number
  total_tasks: number
  completion_percentage: number
  created_at: string
  tasks: RecoveryTaskItem[]
}

export interface AssessmentSummary {
  quiz_id: number
  topic: string
  quiz_type: 'diagnostic' | 'recovery'
  source: string
  status: 'pending' | 'completed'
  score: number | null
  total_marks: number
  percentage: number | null
  completed_at: string | null
}

export interface ProgressComparison {
  topic: string
  initial_score: number | null
  initial_total: number | null
  initial_percentage: number | null
  recovery_score: number | null
  recovery_total: number | null
  recovery_percentage: number | null
  improvement_pp: number | null
}

export interface StudentDashboardData {
  student: StudentSummary
  has_data: boolean
  available_exams: ExamItem[]
  selected_exam: ExamItem | null
  performance: {
    total_obtained: number
    total_max: number
    marks_lost: number
    percentage: number
    class_average_percentage: number
    topics_requiring_attention: number
    completed_recovery_tasks: number
    total_recovery_tasks: number
    latest_improvement_pp: number | null
    reflections_completed: number
    total_questions: number
  } | null
  unit_performance: UnitPerformance[]
  questions: StudentQuestionRow[]
  diagnostics: DiagnosticItem[]
  recovery_plans: RecoveryPlanItem[]
  assessments: AssessmentSummary[]
  progress_comparisons: ProgressComparison[]
}

export interface QuizQuestionClient {
  question_uid: string
  question: string
  options: string[]
  topic: string
  difficulty: string
}

export interface GeneratedAssessment {
  quiz_id: number
  student_id: string
  topic: string
  quiz_type: 'diagnostic' | 'recovery'
  source: string
  question_count: number
  questions: QuizQuestionClient[]
}

export interface QuizResultBreakdown {
  question_uid: string
  question: string
  options: string[]
  selected_option: number
  correct_option: number
  is_correct: boolean
  explanation: string
  difficulty: string
}

export interface QuizSubmissionResult {
  attempt_id: number
  quiz_id: number
  topic: string
  quiz_type: 'diagnostic' | 'recovery'
  score: number
  total_marks: number
  percentage: number
  diagnostic_update?: string | null
  comparison?: {
    initial_score: number | null
    initial_total: number | null
    initial_percentage: number | null
    recovery_score: number
    recovery_total: number
    recovery_percentage: number
    improvement_percentage_points: number | null
  } | null
  recommendation?: string | null
  breakdown: QuizResultBreakdown[]
  completed_at: string
}

export interface FacultyAnalyticsResponse {
  has_data: boolean
  hod_anonymized: boolean
  selected_exam: (ExamItem & { max_marks: number }) | null
  available_filters: {
    classes: string[]
    subjects: string[]
    units: string[]
    topics: string[]
    exams: { id: number; label: string }[]
  }
  metrics: {
    total_students: number
    average_marks: number
    max_marks: number
    average_percentage: number
    class_pass_percentage: number
    most_difficult_unit: string
    students_requiring_checkins: number
    recovery_completion_rate: number
    total_recovery_plans: number
  } | null
  charts: {
    unit_wise_average_marks: {
      unit: string
      average_marks: number
      max_marks: number
      average_percentage: number
    }[]
    marks_lost_by_unit: {
      unit: string
      marks_lost: number
      share_percentage: number
      is_outlier: boolean
    }[]
    question_wise_difficulty: {
      question_id: string
      unit: string
      topic: string
      max_marks: number
      average_marks: number
      average_percentage: number
      loss_rate: number
      confident_rate: number | null
      confident_misconceptions: number
    }[]
    suspected_gap_distribution: {
      cause: string
      count: number
      percentage: number
    }[]
    student_recovery_progress: {
      stage: string
      count: number
    }[]
    topic_heatmap: {
      topic: string
      unit: string
      average_percentage: number
      loss_percentage: number
      total_marks_lost: number
      dominant_reflection: string
    }[]
  } | null
  actionable_suggestions: string[]
}

export interface StudentMonitoringRow {
  student_id: string
  student_name: string
  total_marks: number
  max_marks: number
  percentage: number
  weakest_topic: string
  suspected_cause: string
  recovery_status: 'Needs check-in' | 'In recovery' | 'On track' | 'Recovered'
  latest_progress: string
}
