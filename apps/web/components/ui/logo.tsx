import { AudioLines } from 'lucide-react'

export function Logo({ strokeWidth = 2 }: { strokeWidth?: number }) {
  return (
    <>
      <AudioLines size={29} strokeWidth={strokeWidth} />
      SayBack
    </>
  )
}
