import React from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { clsx } from 'clsx'

export function cn(...inputs: Array<string | false | null | undefined>) {
  return clsx(inputs)
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <div className={cn('bloom-card p-5', className)}>{children}</div>
}

type BadgeTone = 'mint' | 'forest' | 'lavender' | 'coral' | 'neutral'

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode
  tone?: BadgeTone
  className?: string
}) {
  const styles: Record<BadgeTone, string> = {
    mint: 'bg-[#64DBE8]/15 text-[#64DBE8] border-[#64DBE8]/50',
    forest: 'bg-[#FF5A0A] text-white border-[#FF5A0A]',
    lavender: 'bg-[#64DBE8] text-[#04141E] border-[#64DBE8]',
    coral: 'bg-[#FF5A0A]/18 text-[#FF8F57] border-[#FF5A0A]/55',
    neutral: 'bg-[#184965] text-[#D8F6FA] border-[#2B6E91]',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = 'default',
}: {
  label: string
  value: string | number
  subtext?: string
  icon?: React.ReactNode
  tone?: 'default' | 'mint' | 'lavender' | 'coral'
}) {
  const bgMap = {
    default: 'bg-[#12384E]/94',
    mint: 'bg-[#14425C]/94',
    lavender: 'bg-[#174A66]/94',
    coral: 'bg-[#232D3B]/94',
  }
  return (
    <div className={cn('bloom-card flex flex-col justify-between p-5', bgMap[tone])}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-[#B5EBF2]">{label}</span>
        {icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#64DBE8]/55 bg-[#64DBE8]/18 text-[#64DBE8] shadow-xs">
            {icon}
          </div>
        )}
      </div>
      <div className="mt-3">
        <div className="text-2xl font-semibold tracking-tight text-[#F4FCFD]">{value}</div>
        {subtext && <p className="mt-1 text-xs text-[#B5EBF2]">{subtext}</p>}
      </div>
    </div>
  )
}

export function LoadingPanel({ label = 'Loading learning intelligence...' }: { label?: string }) {
  return (
    <div className="bloom-card flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-[#FF5A0A]" />
      <p className="text-sm font-medium text-[#B5EBF2]">{label}</p>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="bloom-card flex flex-col items-center justify-center p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#64DBE8]/50 bg-[#64DBE8]/18 text-[#64DBE8]">
        <Sparkles className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#F4FCFD]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#B5EBF2]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function EvidenceBadge({
  level,
}: {
  level: 'Strong evidence' | 'Moderate evidence' | 'Limited evidence'
}) {
  const tone: BadgeTone =
    level === 'Strong evidence' ? 'coral' : level === 'Moderate evidence' ? 'lavender' : 'neutral'
  return <Badge tone={tone}>{level}</Badge>
}
