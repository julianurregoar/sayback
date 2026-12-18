import styles from './passport.module.css'
export type Design = {
  code: string
  title: string
  rule: string
  topic: string
  path: string
  ink: string
  paper: string
}
export function Stamp({ design, earned }: { design: Design; earned: boolean }) {
  const { ink, paper, path } = design
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 110 120"
      fill="none"
      stroke="currentColor"
      style={{ color: earned ? ink : '#939087' }}
      className={styles.stamp}
    >
      <rect x="6" y="6" width="98" height="108" fill={earned ? paper : '#f2f0ea'} stroke="none" />
      <rect
        x="6"
        y="6"
        width="98"
        height="108"
        stroke={earned ? paper : '#f2f0ea'}
        strokeWidth="8"
        strokeDasharray="1 9.3"
        strokeLinecap="round"
      />
      <rect
        x="11"
        y="11"
        width="88"
        height="98"
        rx="2"
        strokeWidth="1.6"
        strokeDasharray={earned ? undefined : '4 3'}
      />
      <path d="M18 24h13m48 0h13M18 96h16m42 0h16" />
      <text
        x="55"
        y="27"
        textAnchor="middle"
        fontSize="10"
        fontWeight="650"
        letterSpacing="1"
        stroke="none"
        fill="currentColor"
      >
        TORONTO
      </text>
      <path
        transform="translate(17 28) scale(.7)"
        d={path}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3.5"
      />
      <path
        fill="currentColor"
        stroke="none"
        d="M55 88l2.4 5 5.6.7-4 4 .9 5.3-4.9-2.6-4.9 2.6.9-5.3-4-4 5.6-.7Z"
      />
    </svg>
  )
}
