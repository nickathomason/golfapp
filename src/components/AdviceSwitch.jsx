export default function AdviceSwitch({ on, onChange, disabled = false }) {
  return (
    <label className="flex min-h-[44px] items-start gap-3 py-2">
      <input
        type="checkbox"
        role="switch"
        className="mt-0.5 h-6 w-6 shrink-0 accent-emerald-800"
        checked={on}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="block text-base font-medium">Allow plays-like and caddy advice</span>
        <span className="block text-sm text-gray-600">Not allowed under the Rules of Golf. Agree on it as a group first.</span>
      </span>
    </label>
  )
}
