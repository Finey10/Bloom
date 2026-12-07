import { useCallback, useEffect, useState } from 'react'
import { useDemo } from '../hooks/DemoContext'
import { api } from '../services/api'
import type { StudentDashboardData } from '../types/bloom'

export function useStudentDashboard(examId?: number) {
  const { selectedStudentId } = useDemo()
  const [data, setData] = useState<StudentDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!selectedStudentId) return
    setLoading(true)
    setError(null)
    try {
      const res = await api.getStudentDashboard(selectedStudentId, examId)
      setData(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student dashboard')
    } finally {
      setLoading(false)
    }
  }, [selectedStudentId, examId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { data, loading, error, refresh }
}
