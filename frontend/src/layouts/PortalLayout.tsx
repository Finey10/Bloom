import React, { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Bell,
  BookCheck,
  Brain,
  Calculator,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Compass,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import { BloomLogo } from '../components/shared/BloomLogo'
import { Badge } from '../components/ui/Primitives'
import { useDemo } from '../hooks/DemoContext'
import type { RoleMode } from '../types/bloom'

const STUDENT_NAV = [
  { to: '/student/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/student/diagnostics', label: 'My Diagnostics', icon: Brain },
  { to: '/student/quiz', label: 'Diagnostic Quiz', icon: ClipboardCheck },
  { to: '/student/recovery-plan', label: 'Recovery Plan', icon: CheckSquare },
  { to: '/student/recovery-test', label: 'Recovery Test', icon: BookCheck },
  { to: '/student/progress', label: 'My Progress', icon: TrendingUp },
  { to: '/student/engine-logic', label: 'Diagnostic Math', icon: Calculator },
]

const FACULTY_NAV = [
  { to: '/faculty/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/faculty/upload', label: 'Upload Results', icon: FileSpreadsheet },
  { to: '/faculty/analytics', label: 'Class Analytics', icon: BarChart3 },
  { to: '/faculty/root-cause', label: 'Root-Cause Intelligence', icon: Compass },
  { to: '/faculty/monitoring', label: 'Student Monitoring', icon: Users },
  { to: '/faculty/recovery', label: 'Recovery Tracking', icon: Activity },
  { to: '/faculty/engine-logic', label: 'Diagnostic Math', icon: Calculator },
]

export function PortalLayout({ portalRole }: { portalRole: RoleMode }) {
  const navigate = useNavigate()
  const {
    role,
    setRole,
    selectedStudentId,
    setSelectedStudentId,
    students,
    hodAnonymized,
    setHodAnonymized,
    aiProvider,
    aiConfigured,
  } = useDemo()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  React.useEffect(() => {
    if (role !== portalRole) {
      setRole(portalRole)
    }
  }, [portalRole, role, setRole])

  const navItems = portalRole === 'student' ? STUDENT_NAV : FACULTY_NAV
  const activeStudent = students.find((s) => s.student_id === selectedStudentId)

  const handleRoleSwitch = (nextRole: RoleMode) => {
    setRole(nextRole)
    setProfileOpen(false)
    navigate(nextRole === 'student' ? '/student/overview' : '/faculty/overview')
  }

  return (
    <div className="min-h-screen bg-transparent text-[#F2FCFD]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#64DBE8]/50 bg-[#0D2B3D]/95 text-[#F4FCFD] backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="inline-flex items-center justify-center rounded-xl border border-[#64DBE8]/45 bg-[#184965] p-2 text-[#64DBE8] transition hover:bg-[#1E5676]"
              aria-label="Toggle floating sidebar"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <NavLink to="/" className="flex shrink-0 items-center gap-3">
              <BloomLogo size="sm" />
            </NavLink>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Role Switcher */}
            <div className="hidden shrink-0 items-center rounded-xl border border-[#296B8C] bg-[#184965] p-1 sm:flex">
              <button
                type="button"
                onClick={() => handleRoleSwitch('student')}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  portalRole === 'student'
                    ? 'bg-[#FF5A0A] text-white shadow-xs'
                    : 'text-[#B5EBF2] hover:text-[#F4FCFD]'
                }`}
              >
                Student Portal
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch('faculty')}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  portalRole === 'faculty'
                    ? 'bg-[#FF5A0A] text-white shadow-xs'
                    : 'text-[#B5EBF2] hover:text-[#F4FCFD]'
                }`}
              >
                Faculty Portal
              </button>
            </div>

            {/* Student Selector in Student mode, HOD toggle in Faculty mode */}
            {portalRole === 'student' && students.length > 0 && (
              <div className="hidden shrink-0 items-center gap-1.5 md:flex">
                <label htmlFor="demo-student-select" className="whitespace-nowrap text-xs text-[#B5EBF2]">
                  Demo ID:
                </label>
                <select
                  id="demo-student-select"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="max-w-[185px] rounded-xl border border-[#296B8C] bg-[#184965] px-2.5 py-1.5 text-xs font-medium text-[#F4FCFD] focus:border-[#FF5A0A] focus:outline-none"
                >
                  {students.map((s) => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.student_id} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {portalRole === 'faculty' && (
              <button
                type="button"
                onClick={() => setHodAnonymized(!hodAnonymized)}
                className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition md:inline-flex ${
                  hodAnonymized
                    ? 'border-[#64DBE8] bg-[#64DBE8]/20 text-[#64DBE8]'
                    : 'border-[#296B8C] bg-[#184965] text-[#B5EBF2] hover:text-[#F4FCFD]'
                }`}
                title="Switch between Faculty view and Anonymized HOD aggregate view"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {hodAnonymized ? 'HOD Anonymized: ON' : 'HOD Anonymized: OFF'}
              </button>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen)
                  setProfileOpen(false)
                }}
                className="relative rounded-xl border border-[#296B8C] bg-[#184965] p-2 text-[#F4FCFD] hover:bg-[#184965]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FF5A0A]" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#296B8C] bg-[#184965] p-4 shadow-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#B5EBF2]">
                      Bloom Activity
                    </span>
                    <Badge tone={aiConfigured ? 'mint' : 'lavender'}>
                      {aiProvider === 'groq'
                        ? 'Groq AI Active'
                        : aiProvider === 'gemini'
                          ? 'Gemini Active'
                          : 'Deterministic Engine'}
                    </Badge>
                  </div>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {portalRole === 'student' ? (
                      <>
                        <div className="rounded-xl bg-[#184965] p-2.5">
                          <p className="font-medium text-[#F4FCFD]">CIE-1 Diagnostics Ready</p>
                          <p className="mt-0.5 text-[#B5EBF2]">
                            Review your evidence-backed root causes and validate them with a 3-question check.
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#1E5676] p-2.5">
                          <p className="font-medium text-[#F4FCFD]">Demo Identity Active</p>
                          <p className="mt-0.5 text-[#B5EBF2]">
                            Viewing records only for {selectedStudentId} ({activeStudent?.name || 'Student'}).
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="rounded-xl bg-[#FF5A0A]/15 p-2.5">
                          <p className="font-medium text-[#FF8F57]">Class-Wide Unit Alert</p>
                          <p className="mt-0.5 text-[#B5EBF2]">
                            Unit 3 shows the highest class-wide marks loss. Check Root-Cause Intelligence.
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#184965] p-2.5">
                          <p className="font-medium text-[#F4FCFD]">Privacy Guard</p>
                          <p className="mt-0.5 text-[#B5EBF2]">
                            Toggle HOD Anonymized mode anytime to inspect aggregate patterns without student names.
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen)
                  setNotifOpen(false)
                }}
                className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#296B8C] bg-[#184965] px-2.5 py-1.5 text-left hover:bg-[#184965]"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#184965] text-xs font-semibold text-[#F4FCFD]">
                  {portalRole === 'student' ? (selectedStudentId.slice(0, 3) || 'STU') : 'FAC'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="whitespace-nowrap text-xs font-semibold leading-tight text-[#F4FCFD]">
                    {portalRole === 'student'
                      ? activeStudent?.name || selectedStudentId
                      : hodAnonymized
                        ? 'HOD Aggregate View'
                        : 'Dr. Ananya Rao'}
                  </p>
                  <p className="whitespace-nowrap text-[11px] text-[#B5EBF2]">
                    {portalRole === 'student' ? `${selectedStudentId} · Student` : 'CSE Faculty'}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#B5EBF2]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#296B8C] bg-[#184965] p-3 shadow-xl">
                  <p className="px-2 py-1 text-[11px] font-medium text-[#B5EBF2]">
                    Demo Role Switcher (Not production auth)
                  </p>
                  <div className="mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => handleRoleSwitch('student')}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#F4FCFD] hover:bg-[#1E5676]"
                    >
                      <GraduationCap className="h-4 w-4 text-[#F4FCFD]" />
                      Switch to Student Portal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRoleSwitch('faculty')}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#F4FCFD] hover:bg-[#1E5676]"
                    >
                      <Sparkles className="h-4 w-4 text-[#F4FCFD]" />
                      Switch to Faculty Portal
                    </button>
                  </div>

                  {portalRole === 'student' && students.length > 0 && (
                    <div className="mt-2 border-t border-[#296B8C] pt-2 md:hidden">
                      <label className="block px-2 text-[11px] font-medium text-[#B5EBF2]">
                        Select Demo Student
                      </label>
                      <select
                        value={selectedStudentId}
                        onChange={(e) => setSelectedStudentId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#296B8C] bg-[#184965] px-2.5 py-1.5 text-xs"
                      >
                        {students.map((s) => (
                          <option key={s.student_id} value={s.student_id}>
                            {s.student_id} · {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {portalRole === 'faculty' && (
                    <div className="mt-2 border-t border-[#296B8C] pt-2 md:hidden">
                      <button
                        type="button"
                        onClick={() => setHodAnonymized(!hodAnonymized)}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-[#F4FCFD] hover:bg-[#184965]"
                      >
                        <span>HOD Anonymized Mode</span>
                        <Badge tone={hodAnonymized ? 'mint' : 'neutral'}>
                          {hodAnonymized ? 'ON' : 'OFF'}
                        </Badge>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px]">
        {/* Backdrop when floating sidebar is open */}
        {mobileOpen && (
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 top-16 z-30 bg-[#04141E]/45 backdrop-blur-[1px]"
            aria-hidden="true"
          />
        )}

        {/* Floating Sidebar */}
        {mobileOpen && (
          <aside className="fixed left-4 top-20 z-40 max-h-[calc(100vh-6rem)] w-64 overflow-y-auto rounded-2xl border border-[#64DBE8]/55 bg-[#12384E]/95 px-4 py-5 text-[#F4FCFD] shadow-2xl backdrop-blur-md">
            <div className="mb-4 px-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B5EBF2]">
                {portalRole === 'student' ? 'Student Workspace' : 'Faculty Intelligence'}
              </p>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-[#FF5A0A] text-white shadow-xs'
                          : 'text-[#F4FCFD] hover:bg-[#1E5676] hover:text-[#F4FCFD]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>

            <div className="mt-8 rounded-2xl border border-[#296B8C] bg-[#184965] p-4">
              <p className="text-xs font-semibold text-[#F4FCFD]">Recovery Loop</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#B5EBF2]">
                DIAGNOSE → VALIDATE → RECOVER → VERIFY
              </p>
              <p className="mt-2 text-[11px] text-[#B5EBF2]">
                All diagnoses are evidence-backed hypotheses from marks, reflections, and class trends.
              </p>
            </div>
          </aside>
        )}

        {/* Main Content */}
        <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
