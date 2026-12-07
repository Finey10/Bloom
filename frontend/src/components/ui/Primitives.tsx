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
    mint: 'bg-[#E7F0E7] text-[#243B32] border-[#CBE0CB]',
    forest: 'bg-[#243B32] text-white border-[#243B32]',
    lavender: 'bg-[#E9E5F4] text-[#4C3F78] border-[#D6CEEC]',
    coral: 'bg-[#FBEAE5] text-[#9A422C] border-[#E9A28F]',
    neutral: 'bg-[#F1F3EE] text-[#4D5951] border-[#DCE2DA]',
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
    default: 'bg-white',
    mint: 'bg-[#E7F0E7]/55',
    lavender: 'bg-[#E9E5F4]/45',
    coral: 'bg-[#FBEAE5]/55',
  }
  return (
    <div className={cn('bloom-card flex flex-col justify-between p-5', bgMap[tone])}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-[#7E8981]">{label}</span>
        {icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#243B32] shadow-xs">
            {icon}
          </div>
        )}
      </div>
      <div className="mt-3">
        <div className="text-2xl font-semibold tracking-tight text-[#26352D]">{value}</div>
        {subtext && <p className="mt-1 text-xs text-[#7E8981]">{subtext}</p>}
      </div>
    </div>
  )
}

export function LoadingPanel({ label = 'Loading learning intelligence...' }: { label?: string }) {
  return (
    <div className="bloom-card flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-[#243B32]" />
      <p className="text-sm font-medium text-[#7E8981]">{label}</p>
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
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E7F0E7] text-[#243B32]">
        <Sparkles className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#26352D]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#7E8981]">{description}</p>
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
