import { Sprout } from 'lucide-react'

export function BloomLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconBox =
    size === 'lg' ? 'h-10 w-10 rounded-xl' : size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-xl'
  const textSize =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-lg' : 'text-xl'
  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className={`${iconBox} flex items-center justify-center bg-[#243B32] text-[#E7F0E7] shadow-xs`}
      >
        <Sprout className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
      </div>
      <span className={`${textSize} font-bold tracking-tight text-[#243B32]`}>bloom.</span>
    </div>
  )
}
