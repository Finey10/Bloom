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
    <div className="min-h-screen bg-[#F7F8F4] text-[#26352D]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5EAE4] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-2 text-[#26352D] hover:bg-[#F7F8F4] lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <NavLink to="/" className="flex shrink-0 items-center gap-3">
              <BloomLogo size="sm" />
            </NavLink>
            <Badge tone="mint" className="hidden whitespace-nowrap xl:inline-flex">
              Hackathon Demo Mode
            </Badge>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Role Switcher */}
            <div className="hidden shrink-0 items-center rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] p-1 sm:flex">
              <button
                type="button"
                onClick={() => handleRoleSwitch('student')}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  portalRole === 'student'
                    ? 'bg-[#243B32] text-white shadow-xs'
                    : 'text-[#7E8981] hover:text-[#26352D]'
                }`}
              >
                Student Portal
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch('faculty')}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  portalRole === 'faculty'
                    ? 'bg-[#243B32] text-white shadow-xs'
                    : 'text-[#7E8981] hover:text-[#26352D]'
                }`}
              >
                Faculty Portal
              </button>
            </div>

            {/* Student Selector in Student mode, HOD toggle in Faculty mode */}
            {portalRole === 'student' && students.length > 0 && (
              <div className="hidden shrink-0 items-center gap-1.5 md:flex">
                <label htmlFor="demo-student-select" className="whitespace-nowrap text-xs text-[#7E8981]">
                  Demo ID:
                </label>
                <select
                  id="demo-student-select"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="max-w-[185px] rounded-xl border border-[#DCE2DA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#26352D] focus:border-[#243B32] focus:outline-none"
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
                    ? 'border-[#243B32] bg-[#E7F0E7] text-[#243B32]'
                    : 'border-[#DCE2DA] bg-white text-[#7E8981] hover:text-[#26352D]'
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
                className="relative rounded-xl border border-[#E5EAE4] bg-white p-2 text-[#26352D] hover:bg-[#F7F8F4]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#E9A28F]" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E5EAE4] bg-white p-4 shadow-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#7E8981]">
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
                        <div className="rounded-xl bg-[#F7F8F4] p-2.5">
                          <p className="font-medium text-[#26352D]">CIE-1 Diagnostics Ready</p>
                          <p className="mt-0.5 text-[#7E8981]">
                            Review your evidence-backed root causes and validate them with a 3-question check.
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#E7F0E7]/60 p-2.5">
                          <p className="font-medium text-[#243B32]">Demo Identity Active</p>
                          <p className="mt-0.5 text-[#7E8981]">
                            Viewing records only for {selectedStudentId} ({activeStudent?.name || 'Student'}).
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="rounded-xl bg-[#FBEAE5]/60 p-2.5">
                          <p className="font-medium text-[#9A422C]">Class-Wide Unit Alert</p>
                          <p className="mt-0.5 text-[#7E8981]">
                            Unit 3 shows the highest class-wide marks loss. Check Root-Cause Intelligence.
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#F7F8F4] p-2.5">
                          <p className="font-medium text-[#26352D]">Privacy Guard</p>
                          <p className="mt-0.5 text-[#7E8981]">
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
                className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#E5EAE4] bg-white px-2.5 py-1.5 text-left hover:bg-[#F7F8F4]"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E7F0E7] text-xs font-semibold text-[#243B32]">
                  {portalRole === 'student' ? (selectedStudentId.slice(0, 3) || 'STU') : 'FAC'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="whitespace-nowrap text-xs font-semibold leading-tight text-[#26352D]">
                    {portalRole === 'student'
                      ? activeStudent?.name || selectedStudentId
                      : hodAnonymized
                        ? 'HOD Aggregate View'
                        : 'Dr. Ananya Rao'}
                  </p>
                  <p className="whitespace-nowrap text-[11px] text-[#7E8981]">
                    {portalRole === 'student' ? `${selectedStudentId} · Student` : 'CSE Faculty'}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7E8981]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E5EAE4] bg-white p-3 shadow-xl">
                  <p className="px-2 py-1 text-[11px] font-medium text-[#7E8981]">
                    Demo Role Switcher (Not production auth)
                  </p>
                  <div className="mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => handleRoleSwitch('student')}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#26352D] hover:bg-[#E7F0E7]/60"
                    >
                      <GraduationCap className="h-4 w-4 text-[#243B32]" />
                      Switch to Student Portal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRoleSwitch('faculty')}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#26352D] hover:bg-[#E7F0E7]/60"
                    >
                      <Sparkles className="h-4 w-4 text-[#243B32]" />
                      Switch to Faculty Portal
                    </button>
                  </div>

                  {portalRole === 'student' && students.length > 0 && (
                    <div className="mt-2 border-t border-[#E5EAE4] pt-2 md:hidden">
                      <label className="block px-2 text-[11px] font-medium text-[#7E8981]">
                        Select Demo Student
                      </label>
                      <select
                        value={selectedStudentId}
                        onChange={(e) => setSelectedStudentId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#DCE2DA] bg-[#F7F8F4] px-2.5 py-1.5 text-xs"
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
                    <div className="mt-2 border-t border-[#E5EAE4] pt-2 md:hidden">
                      <button
                        type="button"
                        onClick={() => setHodAnonymized(!hodAnonymized)}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-[#26352D] hover:bg-[#F7F8F4]"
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

      <div className="mx-auto flex max-w-[1440px]">
        {/* Sidebar Desktop & Mobile Drawer */}
        <aside
          className={`${
            mobileOpen ? 'fixed inset-y-16 left-0 z-20 block w-64 shadow-xl' : 'hidden'
          } w-64 shrink-0 border-r border-[#E5EAE4] bg-white px-4 py-6 lg:block`}
        >
          <div className="mb-4 px-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7E8981]">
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
                        ? 'bg-[#243B32] text-white shadow-xs'
                        : 'text-[#4D5951] hover:bg-[#E7F0E7]/60 hover:text-[#243B32]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="mt-8 rounded-2xl border border-[#E5EAE4] bg-[#F7F8F4] p-4">
            <p className="text-xs font-semibold text-[#243B32]">Recovery Loop</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#7E8981]">
              DIAGNOSE → VALIDATE → RECOVER → VERIFY
            </p>
            <p className="mt-2 text-[11px] text-[#7E8981]">
              All diagnoses are evidence-backed hypotheses from marks, reflections, and class trends.
            </p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
