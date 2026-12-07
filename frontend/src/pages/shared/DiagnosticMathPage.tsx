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
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#243B32]">
            Explainable Diagnostic Mathematics
          </h1>
          <p className="mt-1 text-sm text-[#7E8981]">
            Exact deterministic equations, thresholds, and state transitions powering Bloom&apos;s diagnostic engine.
          </p>
        </div>
      </div>

      {/* Live Engineering Sandbox */}
      <Card className="border-[#CBE0CB] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAE4] pb-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#243B32]" />
            <h2 className="text-base font-semibold text-[#26352D]">
              Live Rule Evaluator (Interactive Sandbox)
            </h2>
          </div>
          <Badge tone="lavender">Test any edge case live (e.g. Confident + 4/10 vs 8/10)</Badge>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Inputs */}
          <div className="space-y-4 lg:col-span-6">
            <div>
              <div className="flex justify-between text-xs font-medium text-[#26352D]">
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
                className="mt-1.5 w-full accent-[#243B32]"
              />
              <div className="mt-1 flex items-center gap-2 text-[11px] text-[#7E8981]">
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
                        ? 'border-[#243B32] bg-[#243B32] text-white'
                        : 'border-[#DCE2DA] bg-[#F7F8F4] text-[#4D5951]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#26352D]">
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
                        ? 'border-[#243B32] bg-[#243B32] text-white'
                        : 'border-[#DCE2DA] bg-[#F7F8F4] text-[#4D5951]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#26352D]">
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
                className="mt-1.5 w-full accent-[#243B32]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#26352D]">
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
                        ? 'border-[#243B32] bg-[#E7F0E7] text-[#243B32]'
                        : 'border-[#DCE2DA] bg-[#F7F8F4] text-[#4D5951]'
                    }`}
                  >
                    {k}/3 ({Math.round((k / 3) * 100)}%)
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Deterministic Output */}
          <div className="space-y-3 rounded-2xl border border-[#DCE2DA] bg-[#F7F8F4] p-5 lg:col-span-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7E8981]">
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
              <div className="rounded-xl bg-white p-2.5">
                <p className="text-[11px] text-[#7E8981]">Score %</p>
                <p className="font-mono text-base font-bold text-[#26352D]">{sim.scorePct}%</p>
              </div>
              <div className="rounded-xl bg-white p-2.5">
                <p className="text-[11px] text-[#7E8981]">Loss %</p>
                <p className="font-mono text-base font-bold text-[#9A422C]">{sim.lossPct}%</p>
              </div>
              <div className="rounded-xl bg-white p-2.5">
                <p className="text-[11px] text-[#7E8981]">Signals (S)</p>
                <p className="font-mono text-base font-bold text-[#243B32]">{sim.signals} / 3</p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl bg-white p-3.5 text-xs">
              <p>
                <span className="font-semibold text-[#243B32]">Triggered Rule:</span>{' '}
                <code className="rounded bg-[#E7F0E7] px-1.5 py-0.5 font-mono text-[#243B32]">{sim.rule}</code>
              </p>
              <p>
                <span className="font-semibold text-[#243B32]">Hypothesis:</span> {sim.suspectedCause}
              </p>
              <p>
                <span className="font-semibold text-[#243B32]">Micro-Assessment Refinement:</span>{' '}
                <Badge tone={sim.validationStatus === 'refined' ? 'lavender' : 'coral'}>
                  {sim.validationStatus}
                </Badge>{' '}
                <span className="text-[#7E8981]">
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
          <div className="flex items-center gap-2 text-sm font-semibold text-[#243B32]">
            <Calculator className="h-4 w-4" />
            1. Topic Loss &amp; Noise Gate
          </div>
          <div className="space-y-2 rounded-xl bg-[#F7F8F4] p-3.5 font-mono text-xs text-[#26352D]">
            <p>Lost_q = Max_q − Obtained_q</p>
            <p>Score%_T = (Σ Obtained_q / Σ Max_q) × 100</p>
            <p>Loss%_T = 100 − Score%_T</p>
            <p className="text-[#7E8981]">Noise Gate: skip T if Loss%_T &lt; 15% ∧ ¬Outlier_T</p>
          </div>
          <p className="text-xs text-[#7E8981]">
            Questions tagged <code className="rounded bg-[#F7F8F4] px-1">Not attempted (Choice)</code> are
            excluded from Σ Max_q and Σ Obtained_q so optional unchosen sub-questions never create false mark losses.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#243B32]">
            <FunctionSquare className="h-4 w-4" />
            2. Marks-Weighted Reflection Dominance
          </div>
          <div className="space-y-2 rounded-xl bg-[#F7F8F4] p-3.5 font-mono text-xs text-[#26352D]">
            <p>W(r) = Σ_(q∈T, refl(q)=r) (Max_q − Obtained_q)</p>
            <p>DominantRefl_T = argmax_r W(r)</p>
          </div>
          <p className="text-xs text-[#7E8981]">
            When a topic spans multiple questions, reflections are weighted by actual marks lost on each question rather than unweighted tag counts.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#243B32]">
            <ShieldCheck className="h-4 w-4" />
            3. Class-Wide Outlier &amp; Unit Loss Share
          </div>
          <div className="space-y-2 rounded-xl bg-[#F7F8F4] p-3.5 font-mono text-xs text-[#26352D]">
            <p>μ_q = (1 / N_att) Σ (Marks_(i,q) / Max_q) × 100</p>
            <p>StruggleRate_q = |&#123;i : Score%_(i,q) &lt; 65%&#125;| / N_att × 100</p>
            <p>Rule E fires if: μ_q &lt; 60% ∨ StruggleRate_q ≥ 50%</p>
            <p>UnitLossShare_U = (Σ_(q∈U) Lost_q / Σ_all Lost_q) × 100</p>
          </div>
          <p className="text-xs text-[#7E8981]">
            Units with <code className="font-mono">UnitLossShare_U ≥ 30%</code> are automatically flagged as faculty revision outliers.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#243B32]">
            <Cpu className="h-4 w-4" />
            4. Evidence Strength &amp; Verification Delta
          </div>
          <div className="space-y-2 rounded-xl bg-[#F7F8F4] p-3.5 font-mono text-xs text-[#26352D]">
            <p>S = I(hasRefl) + I(Loss%_T ≥ 30%) + I(Rule E)</p>
            <p>Strong   ⇔ hasRefl ∧ S ≥ 2 ∧ Loss%_T ≥ 30%</p>
            <p>Moderate ⇔ (hasRefl ∧ Loss%_T ≥ 20%) ∨ S ≥ 2</p>
            <p>Δ_pp = Recovery%_(5Q) − Initial%_(3Q)  (disjoint UIDs)</p>
          </div>
          <p className="text-xs text-[#7E8981]">
            Evidence labels reflect corroborating signal count, never fabricated LLM confidence percentages. Verification requires <code className="font-mono">question_uid</code> disjointness.
          </p>
        </Card>
      </div>

      {/* Rules A-E & IAT Constraint Table */}
      <Card>
        <h2 className="text-base font-semibold text-[#26352D]">Deterministic Rule Matrix (Rules A–E) &amp; Constraints</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5EAE4] text-[#7E8981]">
                <th className="py-2 pr-4 font-medium">Rule</th>
                <th className="py-2 pr-4 font-medium">Boolean Predicate</th>
                <th className="py-2 pr-4 font-medium">Suspected Cause Hypothesis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFEA] font-mono">
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#243B32]">Rule A</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Unsure&quot; ∧ Score%_T &lt; 75%</td>
                <td className="py-2.5 pr-4 font-sans text-[#4D5951]">Conceptual understanding gap</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#243B32]">Rule B</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Ran out of time&quot;</td>
                <td className="py-2.5 pr-4 font-sans text-[#4D5951]">Time-management difficulty</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#243B32]">Rule C</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Could not recall&quot;</td>
                <td className="py-2.5 pr-4 font-sans text-[#4D5951]">Concept recall difficulty</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#243B32]">Rule D</td>
                <td className="py-2.5 pr-4">DominantRefl == &quot;Confident&quot; ∧ Score%_T &lt; 75%</td>
                <td className="py-2.5 pr-4 font-sans text-[#4D5951]">Possible misconception, application error, or careless mistake</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#243B32]">Rule E</td>
                <td className="py-2.5 pr-4">μ_q &lt; 60% ∨ StruggleRate_q ≥ 50%</td>
                <td className="py-2.5 pr-4 font-sans text-[#4D5951]">Class-wide topic difficulty or unclear prompt</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#243B32]">IAT Rule</td>
                <td className="py-2.5 pr-4">Attempted_U ∈ &#123;&#123;a,c&#125;,&#123;a,d&#125;,&#123;b,c&#125;,&#123;b,d&#125;,&#123;c,d&#125;&#125;</td>
                <td className="py-2.5 pr-4 font-sans text-[#4D5951]">Enforces 2-subquestion BL choice constraint; excludes &#123;a,b&#125;</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
