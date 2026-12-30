const GAMES = [
  ['bets', 'Standard bets', 'Front, back, overall and net score.'],
  ['both', 'Standard bets and Quota', 'Quota is one more bet on top.'],
  ['quota', 'Quota only', 'The other bets start off.']
]

export default function GamePicker({ game, onChange }) {
  return (
    <fieldset className="rounded-lg bg-gray-50 px-3 py-2">
      <legend className="sr-only">Game</legend>
      <p className="text-sm font-medium" aria-hidden="true">Game</p>
      {GAMES.map(([value, label, detail]) => (
        <label key={value} className="flex min-h-[44px] items-start gap-3 py-2">
          <input
            type="radio"
            name="game"
            className="mt-0.5 h-6 w-6 shrink-0 accent-emerald-800"
            checked={game === value}
            onChange={() => onChange(value)}
          />
          <span>
            <span className="block text-base font-medium">{label}</span>
            <span className="block text-sm text-gray-600">{detail}</span>
          </span>
        </label>
      ))}
      {game !== 'bets' && (
        <p className="pb-1 text-sm text-gray-600">
          Each player’s quota is 36 minus Round HCP. Bogey 1, par 2, birdie 4, eagle 8, on gross scores. Most points past their quota wins.
        </p>
      )}
    </fieldset>
  )
}
