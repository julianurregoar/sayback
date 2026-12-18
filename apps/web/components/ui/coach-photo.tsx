import Image from 'next/image'
import type { ReactNode } from 'react'

// The adjacent name identifies the coach for screen readers.
export function CoachPhoto({
  name,
  size = 40,
  className = '',
}: {
  name: string
  size?: number
  className?: string
}) {
  return (
    <Image
      className={'rounded-full shrink-0 ' + className}
      src={'/coaches/' + name.toLowerCase() + '.webp'}
      alt=""
      width={size}
      height={size}
      unoptimized
    />
  )
}

export function CoachNote({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <CoachPhoto name={name} size={44} className="ring-2 ring-white shadow-sm" />
      <div className="text-sm leading-snug">
        <strong className="block font-semibold text-stone-900">{name}</strong>
        <span className="text-stone-600">{children}</span>
      </div>
    </div>
  )
}
