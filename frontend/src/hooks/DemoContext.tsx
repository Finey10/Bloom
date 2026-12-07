import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'
import type { RoleMode, StudentSummary } from '../types/bloom'

interface DemoContextValue {
  role: RoleMode
  setRole: (role: RoleMode) => void
  selectedStudentId: string
  setSelectedStudentId: (id: string) => void
  students: StudentSummary[]
  refreshStudents: () => Promise<void>
  hodAnonymized: boolean
  setHodAnonymized: (val: boolean) => void
  aiProvider: string
  aiConfigured: boolean
}

const DemoContext = createContext<DemoContextValue | null>(null)

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<RoleMode>(() => {
    const saved = localStorage.getItem('bloom_demo_role')
    return saved === 'faculty' ? 'faculty' : 'student'
  })
  const [selectedStudentId, setSelectedStudentId] = useState<string>(() => {
    return localStorage.getItem('bloom_demo_student') || 'S001'
  })
  const [students, setStudents] = useState<StudentSummary[]>([])
  const [hodAnonymized, setHodAnonymized] = useState(false)
  const [aiProvider, setAiProvider] = useState('local_bank')
  const [aiConfigured, setAiConfigured] = useState(false)

  const refreshStudents = useCallback(async () => {
    try {
      const res = await api.listStudents()
      setStudents(res.students)
      if (res.students.length > 0 && !res.students.some((s) => s.student_id === selectedStudentId)) {
        setSelectedStudentId(res.students[0].student_id)
      }
    } catch {
      // ignore initial error; pages show clean error state
    }
  }, [selectedStudentId])

  useEffect(() => {
    localStorage.setItem('bloom_demo_role', role)
  }, [role])

  useEffect(() => {
    localStorage.setItem('bloom_demo_student', selectedStudentId)
  }, [selectedStudentId])

  useEffect(() => {
    refreshStudents()
    api
      .health()
      .then((h) => {
        setAiProvider(h.ai_provider || 'local_bank')
        setAiConfigured(Boolean(h.ai_configured))
      })
      .catch(() => {
        setAiProvider('local_bank')
        setAiConfigured(false)
      })
  }, [refreshStudents])

  return (
    <DemoContext.Provider
      value={{
        role,
        setRole,
        selectedStudentId,
        setSelectedStudentId,
        students,
        refreshStudents,
        hodAnonymized,
        setHodAnonymized,
        aiProvider,
        aiConfigured,
      }}
    >
      {children}
    </DemoContext.Provider>
  )
}

export function useDemo() {
  const ctx = useContext(DemoContext)
  if (!ctx) {
    throw new Error('useDemo must be used within DemoProvider')
  }
  return ctx
}
