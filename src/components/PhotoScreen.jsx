// A course photo filling the space above the tab bar, with dark text in its sky. The parent sets
// the size, so notices above it push it down instead of being covered.
export default function PhotoScreen({ children }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-emerald-950">
      <img src="/courses/heritage/hole-08.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
      <div className="home-shade absolute inset-0" />
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-lg flex-col justify-between gap-6 px-5 pb-3 pt-[calc(2.75rem+env(safe-area-inset-top))]">
          {children}
        </div>
      </div>
    </div>
  )
}
