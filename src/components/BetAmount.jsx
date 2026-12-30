// What each loser pays per bet. value is the text being typed.
export default function BetAmount({ value, onChange, onBlur, invalid }) {
  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2">
      <label className="flex min-h-[44px] items-center justify-between gap-3">
        <span>
          <span className="block text-base font-medium">Bet amount</span>
          <span className="block text-sm text-gray-600">What each loser pays, per bet.</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-base">
          <span aria-hidden="true">$</span>
          <input
            className="w-24 min-h-[44px] rounded-lg border bg-white px-3 text-base"
            inputMode="decimal"
            autoComplete="off"
            aria-label="Bet amount in dollars"
            aria-invalid={invalid}
            value={value}
            onFocus={(event) => event.target.select()}
            onChange={(event) => onChange(event.target.value)}
            onBlur={onBlur}
          />
        </span>
      </label>
      {invalid && <p className="text-sm text-red-700" role="alert">Type an amount from 0 to 1000, such as 5 or 2.50.</p>}
    </div>
  )
}
