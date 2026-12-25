import { playerInitials } from '../leaderboard'

function Avatar({ player, tone }) {
  const hud = tone === 'hud'
  if (player.photoUrl) {
    return (
      <img
        src={player.photoUrl}
        alt=""
        className="h-9 w-9 rounded-full object-cover"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold ${
        hud ? 'bg-white/15 text-white' : 'bg-emerald-100 text-emerald-900'
      }`}
    >
      {playerInitials(player.name)}
    </span>
  )
}

function LeaderCard({ row, tone }) {
  const hud = tone === 'hud'
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <Avatar player={row.player} tone={tone} />
      <p className={`max-w-full truncate text-xs font-semibold ${hud ? 'text-white' : 'text-gray-800'}`}>
        {row.player.name}
      </p>
      <p className={`text-2xl font-bold tabular-nums leading-none ${hud ? 'text-white' : 'text-emerald-950'}`}>
        {row.holesWon}
      </p>
      <p
        className={`min-h-[1.1rem] text-sm tracking-wide ${hud ? 'text-lime-300' : 'text-emerald-800'}`}
        aria-label={row.marks.length ? `${row.player.name} marks: ${row.marks.join(' ')}` : `${row.player.name} has no hole or greenie marks yet`}
      >
        {row.marks.join(' ') || '·'}
      </p>
    </div>
  )
}

export default function RoundLeaderboard({ board, tone = 'light' }) {
  const hud = tone === 'hud'
  const shell = hud ? 'hole-hud-glass rounded-3xl px-3 py-3' : 'rounded-2xl border bg-white px-3 py-3'
  const label = hud ? 'text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70' : 'text-xs font-semibold uppercase tracking-wide text-gray-500'

  if (!board) return null

  if (board.allSquare) {
    return (
      <section className={shell} aria-label="Live leaderboard, all square">
        <p className={label}>Leaders</p>
        <p className={`mt-1 text-center text-3xl font-bold tracking-wide ${hud ? 'text-white' : 'text-emerald-950'}`}>AS</p>
        <p className={`text-center text-sm ${hud ? 'text-white/70' : 'text-gray-600'}`}>All Square</p>
      </section>
    )
  }

  return (
    <section className={shell} aria-label="Live leaderboard">
      <p className={label}>
        {board.leaders.length === 1 ? 'Leader' : 'Leaders'}
      </p>
      <div className="mt-2 flex items-start justify-center gap-3">
        {board.leaders.map((row) => (
          <LeaderCard key={row.player.player_id} row={row} tone={tone} />
        ))}
      </div>
    </section>
  )
}
