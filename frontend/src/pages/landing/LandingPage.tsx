import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { BloomLogo } from '../../components/shared/BloomLogo'
import { Badge, Card } from '../../components/ui/Primitives'
import { useDemo } from '../../hooks/DemoContext'

const WORKFLOW_STEPS = [
  {
    step: '01 · DIAGNOSE',
    title: 'Marks + 30-Second Reflection',
    description:
      'Faculty upload existing CIE Excel sheets—no answer-paper scanning needed. Students tag how each question felt.',
    tone: 'bg-[#64DBE8]/15 text-[#64DBE8]',
  },
  {
    step: '02 · VALIDATE',
    title: '3-Question Micro-Assessment',
    description:
      'Bloom tests probable learning gaps with a short topic check to confirm or refine the diagnosis.',
    tone: 'bg-[#64DBE8] text-[#04141E]',
  },
  {
    step: '03 · RECOVER',
    title: 'Personalized 4-Day Plan',
    description:
      'Students follow actionable daily tasks tailored to whether the setback came from concepts, recall, or pacing.',
    tone: 'bg-[#FF5A0A]/20 text-[#FF8F57]',
  },
  {
    step: '04 · VERIFY',
    title: 'Before & After Proof',
    description:
      'A fresh 5-question recovery assessment measures real percentage-point improvement without fabricated claims.',
    tone: 'bg-[#64DBE8]/15 text-[#64DBE8]',
  },
]

const FEATURES = [
  {
    icon: Brain,
    title: 'Root-Cause Diagnostic Engine',
    description:
      'Matches question-wise marks, post-exam reflections, attendance, and class difficulty into transparent hypotheses.',
  },
  {
    icon: ClipboardCheck,
    title: 'Diagnostic Micro-Assessments',
    description:
      '3-question topic checks validate whether a mark drop reflects a true concept gap or exam-time pressure.',
  },
  {
    icon: CheckCircle2,
    title: 'Personalized Recovery Plans',
    description:
      'Actionable 4-day study cards with duration estimates, curated resources, and persistent task tracking.',
  },
  {
    icon: TrendingUp,
    title: 'Recovery Verification',
    description:
      'Fresh 5-question post-plan tests measure real score gains against the initial diagnostic baseline.',
  },
  {
    icon: BarChart3,
    title: 'Faculty & HOD Intelligence',
    description:
      'Unit-loss outliers, topic heatmaps, supportive student check-in lists, and anonymized HOD aggregates.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for Real Campuses',
    description:
      'Zero extra grading burden, offline deterministic fallback if AI is unavailable, and role-scoped privacy.',
  },
]

export function LandingPage() {
  const navigate = useNavigate()
  const { setRole } = useDemo()

  const enterPortal = (target: 'student' | 'faculty') => {
    setRole(target)
    navigate(target === 'student' ? '/student/overview' : '/faculty/overview')
  }

  return (
    <div className="min-h-screen bg-transparent text-[#F2FCFD]">
      {/* Top Navbar */}
      <header className="border-b border-[#64DBE8]/50 bg-[#0D2B3D]/95 text-[#F4FCFD] backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BloomLogo size="md" />
          <div className="flex items-center gap-3">
            <Badge tone="mint" className="hidden sm:inline-flex">
              Campus Innovation Challenge · PS 18
            </Badge>
            <button
              type="button"
              onClick={() => enterPortal('student')}
              className="rounded-xl border border-[#296B8C] bg-[#184965] px-3.5 py-2 text-xs font-semibold text-[#F4FCFD] transition hover:bg-[#1E5676]"
            >
              Student Portal
            </button>
            <button
              type="button"
              onClick={() => enterPortal('faculty')}
              className="rounded-xl bg-[#FF5A0A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#E04C05]"
            >
              Faculty Portal
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Badge tone="lavender" className="mb-4">
              <Sparkles className="h-3 w-3" /> Academic Recovery & Learning Intelligence
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-[#64DBE8] sm:text-5xl sm:leading-[1.12]">
              Grow beyond your grades.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#CBEFF4] sm:text-lg">
              Marks say <em>what</em> you scored, never <em>why</em>. Bloom turns existing CIE marks sheets
              and 30-second student reflections into evidence-backed root-cause diagnostics, targeted recovery plans,
              and verified improvement—without answer-paper scanning.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => enterPortal('student')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A0A] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E04C05]"
              >
                Get Started as Student
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => enterPortal('faculty')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#64DBE8]/70 bg-[#184965] px-5 py-3 text-sm font-semibold text-[#F4FCFD] transition hover:bg-[#184965]"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Enter Faculty Portal
              </button>
            </div>

            <p className="mt-4 text-xs text-[#97DCE5]">
              Preloaded with a synthetic 18-student Operating Systems CIE-1 demo (Student ID: <strong>S001</strong>).
              Demo role switcher simulates student/faculty access for hackathon evaluation.
            </p>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-[#64DBE8]/60 bg-[#12384E]/95 p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#B5EBF2]">
                  Live Diagnostic Example
                </span>
                <Badge tone="coral">Strong evidence</Badge>
              </div>
              <div className="mt-4 rounded-xl bg-[#184965] p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#F4FCFD]">Q5 · Deadlock Prevention</span>
                  <span className="font-semibold text-[#FF8F57]">2 / 8 marks</span>
                </div>
                <p className="mt-1.5 text-xs text-[#B5EBF2]">
                  Student reflection: <strong className="text-[#F4FCFD]">Confident</strong> · Class avg: 34%
                </p>
              </div>
              <div className="mt-4 space-y-2.5 text-xs text-[#F4FCFD]">
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#F4FCFD]" />
                  <span>
                    <strong>Probable Hypothesis:</strong> Possible misconception or application error despite high
                    exam confidence, reinforced by class-wide difficulty.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F4FCFD]" />
                  <span>
                    <strong>Next Step:</strong> Validate with 3-question check → 4-day plan → 5-question verification.
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* How Bloom Works */}
      <section className="border-y border-[#64DBE8]/50 bg-[#0D2B3D]/92 py-14 text-[#F4FCFD]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B5EBF2]">How Bloom Works</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#F4FCFD]">
              A closed-loop academic recovery cycle
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-2xl border border-[#296B8C] bg-[#184965] p-5"
              >
                <div>
                  <span className={`inline-block rounded-lg px-2.5 py-1 text-[11px] font-semibold ${item.tone}`}>
                    {item.step}
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-[#F4FCFD]">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#B5EBF2]">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64DBE8]">Platform Capabilities</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#F4FCFD]">
            Designed for students and faculty on the same dataset
          </h2>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon
            return (
              <Card key={feat.title} className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#64DBE8]/50 bg-[#64DBE8]/15 text-[#64DBE8]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#F4FCFD]">{feat.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#B5EBF2]">{feat.description}</p>
              </Card>
            )
          })}
        </div>
      </section>

      <footer className="border-t border-[#64DBE8]/50 bg-[#0D2B3D]/95 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#B5EBF2] sm:flex-row sm:px-6">
          <span>bloom. — Grow beyond your grades.</span>
          <span>Synthetic demonstration dataset included · Works offline & with optional Gemini API</span>
        </div>
      </footer>
    </div>
  )
}
