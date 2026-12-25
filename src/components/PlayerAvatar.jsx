import { playerInitials } from '../leaderboard'
import { profilePhotoUrl } from '../profilePhotos'

const SIZES = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-2xl'
}

export default function PlayerAvatar({ name, photoUrl, size = 'md', tone = 'light' }) {
  const src = profilePhotoUrl(name, photoUrl)
  const sizeClass = SIZES[size] || SIZES.md
  if (src) {
    return (
      <img
        src={src}
        alt=""
        className={`${sizeClass} shrink-0 rounded-full object-cover`}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full font-semibold ${
        tone === 'hud' ? 'bg-white/15 text-white' : 'bg-emerald-100 text-emerald-900'
      }`}
    >
      {playerInitials(name)}
    </span>
  )
}
