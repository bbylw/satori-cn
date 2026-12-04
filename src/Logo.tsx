import { useId } from "react"

const TILE = "M14 1.5H37.5L46.5 10.5V34Q46.5 46.5 34 46.5H14Q1.5 46.5 1.5 34V14Q1.5 1.5 14 1.5Z"
const S = "M36 14C31 8.6 16.6 8.4 13.8 16.4C11.7 22.2 19 24 24 24C29 24 36.3 25.8 34.2 31.6C31.4 39.6 17 39.4 12 34"

export default function SatoriLogo({ size = 24 }: { size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  return (
    <svg
      className="satori-logo"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Satori"
    >
      <defs>
        <linearGradient id={`st-tile-${uid}`} x1="6" y1="1" x2="42" y2="47" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1c1c31" />
          <stop offset=".55" stopColor="#11111c" />
          <stop offset="1" stopColor="#0a0a11" />
        </linearGradient>
        <radialGradient id={`st-glow-${uid}`} cx=".5" cy=".5" r=".5">
          <stop stopColor="#8b5cf6" stopOpacity=".45" />
          <stop offset="1" stopColor="#8b5cf6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`st-ink-${uid}`} x1="10" y1="11" x2="38" y2="37" gradientUnits="userSpaceOnUse">
          <stop stopColor="#e9d5ff" />
          <stop offset=".4" stopColor="#a78bfa" />
          <stop offset=".72" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
        <clipPath id={`st-clip-${uid}`}>
          <path d={TILE} />
        </clipPath>
      </defs>
      <path d={TILE} fill={`url(#st-tile-${uid})`} stroke="rgba(255,255,255,.13)" strokeWidth="1.5" />
      <g clipPath={`url(#st-clip-${uid})`}>
        <circle cx="16" cy="14" r="20" fill={`url(#st-glow-${uid})`} />
      </g>
      <path d={S} stroke={`url(#st-ink-${uid})`} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
