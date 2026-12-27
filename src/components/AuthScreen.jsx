import { useId } from 'react'

// The frame for signing in and passwords: the 18th at Heritage, with the title in its sky
export function AuthScreen({ title, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-white sm:grid sm:place-items-center sm:bg-gray-50 sm:p-6">
      <div className="w-full bg-white sm:max-w-md sm:overflow-hidden sm:rounded-2xl sm:shadow">
        <div className="auth-photo relative h-[44vh] max-h-[400px] min-h-[190px]">
          <h1 className="px-6 pt-[calc(2.5rem+env(safe-area-inset-top))] text-[2.1rem] font-bold leading-[1.04] tracking-tight text-emerald-950">{title}</h1>
        </div>
        <div className="mx-auto w-full max-w-md space-y-4 px-6 pb-8 pt-6">{children}</div>
      </div>
    </div>
  )
}

export function AuthField({ label, value, onChange, ...input }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      <input
        id={id}
        className="mt-1 w-full min-h-[50px] rounded-lg border border-gray-400 px-3 py-2 text-base"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        {...input}
      />
    </div>
  )
}

export const authButton = 'w-full min-h-[54px] rounded-xl bg-emerald-800 px-3 text-lg font-semibold text-white disabled:opacity-50'
export const authLink = 'w-full min-h-[48px] text-base text-blue-700'
