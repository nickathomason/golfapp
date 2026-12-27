// The buttons for moving through a round, always in reach above the tabs. Content scrolls under it,
// so it leaves room below the last card.
export default function ScoringBar({ tone = 'light', solid = false, children }) {
  const hud = tone === 'hud'
  const look = !hud
    ? 'border-t bg-white py-2'
    : solid ? 'border-t border-white/15 bg-emerald-950 py-2 text-white' : 'bg-gradient-to-t from-emerald-950 via-emerald-950/80 to-transparent pb-2 pt-4 text-white'
  return (
    <>
      <div className="h-16 shrink-0" aria-hidden="true" />
      <div className={`fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 px-3 ${look}`}>
        <div className="mx-auto max-w-lg space-y-2">{children}</div>
      </div>
    </>
  )
}
