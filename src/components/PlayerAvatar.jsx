import { useEffect, useState } from 'react'
import { playerInitials } from '../leaderboard'
import { bundledPhotoUrl, profilePhotoUrl } from '../profilePhotos'

const SIZES = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-2xl'
}

export default function PlayerAvatar({ name, photoUrl, size = 'md', tone = 'light', className = '' }) {
  const preferred = profilePhotoUrl(name, photoUrl)
  const bundled = bundledPhotoUrl(name)
  const [src, setSrc] = useState(preferred)
  const sizeClass = SIZES[size] || SIZES.md

  useEffect(() => {
    setSrc(preferred)
  }, [preferred])

  if (src) {
    return (
      <img
        src={src}
        alt=""
        className={`${sizeClass} shrink-0 rounded-full object-cover ${className}`}
        onError={() => setSrc(src !== bundled ? bundled : '')}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full font-semibold ${
        tone === 'hud' ? 'bg-white/15 text-white' : 'bg-emerald-100 text-emerald-900'
      } ${className}`}
    >
      {playerInitials(name)}
    </span>
  )
}
