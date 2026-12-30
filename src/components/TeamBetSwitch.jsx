export default function TeamBetSwitch({ on, onChange }) {
  return (
    <label className="flex min-h-[44px] items-start gap-3 py-2">
      <input
        type="checkbox"
        role="switch"
        className="mt-0.5 h-6 w-6 shrink-0 accent-emerald-800"
        checked={on}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="block text-base font-medium">Team bet</span>
        <span className="block text-sm text-gray-600">Turn it on to pick teams for this round.</span>
      </span>
    </label>
  )
}
