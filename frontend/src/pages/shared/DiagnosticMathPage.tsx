import { useMemo, useState } from 'react'
import { Calculator, Cpu, FunctionSquare, ShieldCheck, Sliders } from 'lucide-react'
import { Badge, Card } from '../../components/ui/Primitives'
import type { ReflectionType } from '../../types/bloom'

const REFLECTION_CHOICES: Exclude<ReflectionType, 'Not attempted (Choice)'>[] = [
  'Confident',
  'Unsure',
  'Ran out of time',
  'Could not recall the concept',
]

export function DiagnosticMathPage() {
  // Interactive Judge Sandbox state (defaults to the exact "Confident + 4/10" scenario)
  const [marksObtained, setMarksObtained] = useState(4)
  const [maxMarks, setMaxMarks] = useState(10)
  const [reflection, setReflection] = useState<Exclude<ReflectionType, 'Not attempted (Choice)'>>('Confident')
  const [classAvgPct, setClassAvgPct] = useState(38)
  const [quizCorrect, setQuizCorrect] = useState(1)

  const sim = useMemo(() => {
    const safeMax = Math.max(1, maxMarks)
    const clampedGot = Math.min(safeMax, Math.max(0, marksObtained))
    const lost = Number((safeMax - clampedGot).toFixed(2))
    const scorePct = Number(((clampedGot / safeMax) * 100).toFixed(1))
    const lossPct = Number(((lost / safeMax) * 100).toFixed(1))
    const classOutlier = classAvgPct < 60
    const passesNoiseGate = lossPct >= 15 || classOutlier

    let rule = 'No gap flagged (< 15% loss)'
    let suspectedCause = 'No significant learning gap'
    let signals = 0

    if (passesNoiseGate && lost > 0) {
      if (reflection === 'Unsure' && scorePct < 75) {
        rule = 'Rule A'
        suspectedCause = 'Conceptual understanding gap'
        signals += 1
      } else if (reflection === 'Ran out of time') {
        rule = 'Rule B'
        suspectedCause = 'Time-management difficulty'
        signals += 1
      } else if (reflection === 'Could not recall the concept') {
        rule = 'Rule C'
        suspectedCause = 'Concept recall difficulty'
        signals += 1
      } else if (reflection === 'Confident' && scorePct < 75) {
        rule = 'Rule D'
        suspectedCause = 'Possible misconception, application error, or careless mistake'
        signals += 1
      } else {
        rule = 'Threshold Check'
        suspectedCause = 'Minor deduction (score ≥ 75%)'
      }

      if (lossPct >= 30) signals += 1
      if (classOutlier) {
        signals += 1
        rule = `${rule} + Rule E`
      }
    }

    let evidenceLevel: 'Strong evidence' | 'Moderate evidence' | 'Limited evidence' = 'Limited evidence'
    if (signals >= 2 && lossPct >= 30) {
      evidenceLevel = 'Strong evidence'
    } else if (lossPct >= 20 || signals >= 2) {
      evidenceLevel = 'Moderate evidence'
    }

    const quizPct = Number(((quizCorrect / 3) * 100).toFixed(1))
    const validationStatus = quizPct >= 66.7 ? 'refined' : 'validated'

    return {
      lost,
      scorePct,
      lossPct,
      classOutlier,
      passesNoiseGate,
      rule,
      suspectedCause,
      signals,
      evidenceLevel,
      quizPct,
      validationStatus,
    }
  }, [marksObtained, maxMarks, reflection, classAvgPct, quizCorrect])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="forest">
              <Cpu className="h-3 w-3" /> Deterministic Rule Engine
            </Badge>
            <Badge tone="mint">Zero Black-Box ML</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#64DBE8]">
            Explainable Diagnostic Mathematics
          </h1>
          <p className="mt-1 text-sm text-[#CBEFF4]">
            Exact deterministic equations, thresholds, and state transitions powering Bloom&apos;s diagnostic engine.
          </p>
        </div>
      </div>

      {/* Live Engineering Sandbox */}
      <Card className="border-[#64DBE8]/45 bg-[#12384E]/95 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#296B8C] pb-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#F4FCFD]" />
            <h2 className="text-base font-semibold text-[#F4FCFD]">
              Live Rule Evaluator (Interactive Sandbox)
            </h2>
          </div>
          <Badge tone="lavender">Test any edge case live (e.g. Confident + 4/10 vs 8/10)</Badge>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Inputs */}
          <div className="space-y-4 lg:col-span-6">
            <div>
              <div className="flex justify-between text-xs font-medium text-[#F4FCFD]">
                <span>Student Score on Question / Topic</span>
                <span className="font-mono font-semibold">
                  {marksObtained} / {maxMarks}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxMarks}
                step={1}
                value={marksObtained}
                onChange={(e) => setMarksObtained(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#FF5A0A]"
              />
              <div className="mt-1 flex items-center gap-2 text-[11px] text-[#B5EBF2]">
                <span>Max Marks:</span>
                {[5, 8, 10].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMaxMarks(m)
                      if (marksObtained > m) setMarksObtained(m)
                    }}
                    className={`rounded-lg border px-2 py-0.5 font-mono ${
                      maxMarks === m
                        ? 'border-[#FF5A0A] bg-[#FF5A0A] text-white'
                        : 'border-[#296B8C] bg-[#184965] text-[#D8F6FA]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F4FCFD]">
                30-Second Post-Exam Reflection Tag
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {REFLECTION_CHOICES.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setReflection(opt)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      reflection === opt
                        ? 'border-[#FF5A0A] bg-[#FF5A0A] text-white'
                        : 'border-[#296B8C] bg-[#184965] text-[#D8F6FA]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#F4FCFD]">
                <span>Class Average on Question (μ_q)</span>
                <span className="font-mono font-semibold">{classAvgPct}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={95}
                step={1}
                value={classAvgPct}
                onChange={(e) => setClassAvgPct(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#FF5A0A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#F4FCFD]">
                Stage 2 Validation: 3-Question Micro-Assessment Score
              </label>
              <div className="mt-1.5 flex gap-2">
                {[0, 1, 2, 3].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setQuizCorrect(k)}
                    className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold ${
                      quizCorrect === k
                        ? 'border-[#64DBE8] bg-[#64DBE8]/18 text-[#F4FCFD]'
                        : 'border-[#296B8C] bg-[#184965] text-[#D8F6FA]'
                    }`}
                  >
                    {k}/3 ({Math.round((k / 3) * 100)}%)
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Deterministic Output */}
          <div className="space-y-3 rounded-2xl border border-[#296B8C] bg-[#184965] p-5 lg:col-span-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#B5EBF2]">
                Computed Engine Output
              </span>
              <Badge
                tone={
                  sim.evidenceLevel === 'Strong evidence'
                    ? 'coral'
                    : sim.evidenceLevel === 'Moderate evidence'
                      ? 'lavender'
                      : 'neutral'
                }
              >
                {sim.evidenceLevel}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#12384E] p-2.5">
                <p className="text-[11px] text-[#B5EBF2]">Score %</p>
                <p className="font-mono text-base font-bold text-[#F4FCFD]">{sim.scorePct}%</p>
              </div>
              <div className="rounded-xl bg-[#12384E] p-2.5">
                <p className="text-[11px] text-[#B5EBF2]">Loss %</p>
                <p className="font-mono text-base font-bold text-[#FF8F57]">{sim.lossPct}%</p>
              </div>
              <div className="rounded-xl bg-[#12384E] p-2.5">
                <p className="text-[11px] text-[#B5EBF2]">Signals (S)</p>
                <p className="font-mono text-base font-bold text-[#F4FCFD]">{sim.signals} / 3</p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl bg-[#12384E] p-3.5 text-xs">
              <p>
                <span className="font-semibold text-[#F4FCFD]">Triggered Rule:</span>{' '}
                <code className="rounded bg-[#64DBE8]/15 px-1.5 py-0.5 font-mono text-[#64DBE8]">{sim.rule}</code>
              </p>
              <p>
                <span className="font-semibold text-[#F4FCFD]">Hypothesis:</span> {sim.suspectedCause}
              </p>
              <p>
                <span className="font-semibold text-[#F4FCFD]">Micro-Assessment Refinement:</span>{' '}
                <Badge tone={sim.validationStatus === 'refined' ? 'lavender' : 'coral'}>
                  {sim.validationStatus}
                </Badge>{' '}
                <span className="text-[#B5EBF2]">
                  ({sim.quizPct}% {sim.quizPct >= 66.7 ? '≥ 66.7% → core concept intact, focus on pacing/slips' : '< 66.7% → gap confirmed, start 4-day plan'})
                </span>
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Mathematical Equations Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4FCFD]">
            <Calculator className="h-4 w-4" />
            1. Topic Loss &amp; Noise Gate
          </div>
          <div className="space-y-2 rounded-xl bg-[#184965] p-3.5 font-mono text-xs text-[#F4FCFD]">
            <p>Lost_q = Max_q − Obtained_q</p>
            <p>Score%_T = (Σ Obtained_q / Σ Max_q) × 100</p>
            <p>Loss%_T = 100 − Score%_T</p>
            <p className="text-[#B5EBF2]">Noise Gate: skip T if Loss%_T &lt; 15% ∧ ¬Outlier_T</p>
          </div>
          <p className="text-xs text-[#B5EBF2]">
            Questions tagged <code className="rounded bg-[#184965] px-1">Not attempted (Choice)</code> are
            excluded from Σ Max_q and Σ Obtained_q so optional unchosen sub-questions never create false mark losses.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4FCFD]">
            <FunctionSquare className="h-4 w-4" />
            2. Marks-Weighted Reflection Dominance
          </div>
          <div className="space-y-2 rounded-xl bg-[#184965] p-3.5 font-mono text-xs text-[#F4FCFD]">
            <p>W(r) = Σ_(q∈T, refl(q)=r) (Max_q − Obtained_q)</p>
            <p>DominantRefl_T = argmax_r W(r)</p>
          </div>
          <p className="text-xs text-[#B5EBF2]">
            When a topic spans multiple questions, reflections are weighted by actual marks lost on each question rather than unweighted tag counts.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4FCFD]">
            <ShieldCheck className="h-4 w-4" />
            3. Class-Wide Outlier &amp; Unit Loss Share
          </div>
          <div className="space-y-2 rounded-xl bg-[#184965] p-3.5 font-mono text-xs text-[#F4FCFD]">
            <p>μ_q = (1 / N_att) Σ (Marks_(i,q) / Max_q) × 100</p>
            <p>StruggleRate_q = |&#123;i : Score%_(i,q) &lt; 65%&#125;| / N_att × 100</p>
            <p>Rule E fires if: μ_q &lt; 60% ∨ StruggleRate_q ≥ 50%</p>
            <p>UnitLossShare_U = (Σ_(q∈U) Lost_q / Σ_all Lost_q) × 100</p>
          </div>
          <p className="text-xs text-[#B5EBF2]">
            Units with <code className="font-mono">UnitLossShare_U ≥ 30%</code> are automatically flagged as faculty revision outliers.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4FCFD]">
            <Cpu className="h-4 w-4" />
            4. Evidence Strength &amp; Verification Delta
          </div>
          <div className="space-y-2 rounded-xl bg-[#184965] p-3.5 font-mono text-xs text-[#F4FCFD]">
            <p>S = I(hasRefl) + I(Loss%_T ≥ 30%) + I(Rule E)</p>
            <p>Strong   ⇔ hasRefl ∧ S ≥ 2 ∧ Loss%_T ≥ 30%</p>
            <p>Moderate ⇔ (hasRefl ∧ Loss%_T ≥ 20%) ∨ S ≥ 2</p>
            <p>Δ_pp = Recovery%_(5Q) − Initial%_(3Q)  (disjoint UIDs)</p>
          </div>
          <p className="text-xs text-[#B5EBF2]">
            Evidence labels reflect corroborating signal count, never fabricated LLM confidence percentages. Verification requires <code className="font-mono">question_uid</code> disjointness.
          </p>
        </Card>
      </div>

      {/* Rules A-E & IAT Constraint Table */}
      <Card>
        <h2 className="text-base font-semibold text-[#F4FCFD]">Deterministic Rule Matrix (Rules A–E) &amp; Constraints</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#296B8C] text-[#B5EBF2]">
                <th className="py-2 pr-4 font-medium">Rule</th>
                <th className="py-2 pr-4 font-medium">Boolean Predicate</th>
                <th className="py-2 pr-4 font-medium">Suspected Cause Hypothesis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#215875] font-mono">
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F4FCFD]">Rule A</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Unsure&quot; ∧ Score%_T &lt; 75%</td>
                <td className="py-2.5 pr-4 font-sans text-[#D8F6FA]">Conceptual understanding gap</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F4FCFD]">Rule B</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Ran out of time&quot;</td>
                <td className="py-2.5 pr-4 font-sans text-[#D8F6FA]">Time-management difficulty</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F4FCFD]">Rule C</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Could not recall&quot;</td>
                <td className="py-2.5 pr-4 font-sans text-[#D8F6FA]">Concept recall difficulty</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F4FCFD]">Rule D</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Confident&quot; ∧ Score%_T &lt; 75%</td>
                <td className="py-2.5 pr-4 font-sans text-[#D8F6FA]">Possible misconception, application error, or careless mistake</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F4FCFD]">Rule E</td>
                <td className="py-2.5 pr-4">μ_q &lt; 60% ∨ StruggleRate_q ≥ 50%</td>
                <td className="py-2.5 pr-4 font-sans text-[#D8F6FA]">Class-wide topic difficulty or unclear prompt</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#F4FCFD]">IAT Rule</td>
                <td className="py-2.5 pr-4">Attempted_U ∈ &#123;&#123;a,c&#125;,&#123;a,d&#125;,&#123;b,c&#125;,&#123;b,d&#125;,&#123;c,d&#125;&#125;</td>
                <td className="py-2.5 pr-4 font-sans text-[#D8F6FA]">Enforces 2-subquestion BL choice constraint; excludes &#123;a,b&#125;</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
