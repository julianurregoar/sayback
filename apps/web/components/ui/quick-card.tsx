import type { ReactNode } from 'react'
import styles from './quick-card.module.css'

export function QuickCard({
  icon,
  label,
  detail,
  onClick,
  expanded,
  dialog = false,
  name,
}: {
  icon: ReactNode
  label: string
  detail: string
  onClick: () => void
  expanded?: boolean
  dialog?: boolean
  name?: string
}) {
  return (
    <button
      type="button"
      className={styles.card}
      aria-label={name}
      aria-expanded={expanded}
      aria-haspopup={dialog ? 'dialog' : undefined}
      onClick={onClick}
    >
      <span className={styles.icon} aria-hidden>
        {icon}
      </span>
      <span className="min-w-0">
        <strong>{label}</strong>
        <span className={styles.detail}>{detail}</span>
      </span>
    </button>
  )
}
