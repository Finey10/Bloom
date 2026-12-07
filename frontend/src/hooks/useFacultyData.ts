import { useCallback, useEffect, useState } from 'react'
import { useDemo } from '../hooks/DemoContext'
import { api } from '../services/api'
import type { FacultyAnalyticsResponse, StudentMonitoringRow } from '../types/bloom'

export interface FacultyFilters {
  exam_id?: number
  class_name: string
  subject: string
  unit: string
  topic: string
}

export function useFacultyData() {
  const { hodAnonymized } = useDemo()
  const [filters, setFilters] = useState<FacultyFilters>({
    class_name: 'All',
    subject: 'All',
    unit: 'All',
    topic: 'All',
  })
  const [analytics, setAnalytics] = useState<FacultyAnalyticsResponse | null>(null)
  const [monitoring, setMonitoring] = useState<StudentMonitoringRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [anaRes, monRes] = await Promise.all([
        api.getFacultyAnalytics({ ...filters, hod_anonymized: hodAnonymized }),
        api.getStudentMonitoring({ ...filters, hod_anonymized: hodAnonymized }),
      ])
      setAnalytics(anaRes)
      setMonitoring(monRes.rows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load faculty analytics')
    } finally {
      setLoading(false)
    }
  }, [filters, hodAnonymized])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { filters, setFilters, analytics, monitoring, loading, error, refresh }
}
