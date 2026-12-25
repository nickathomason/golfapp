export default function HoleHud({ imageSrc, imageAlt, onImageError, children }) {
  return (
    <div className="fixed inset-x-0 top-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 overflow-hidden bg-emerald-950 text-white">
      {imageSrc && (
        <img
          src={imageSrc}
          alt={imageAlt}
          className="absolute inset-0 h-full w-full object-cover"
          decoding="async"
          fetchPriority="high"
          onError={onImageError}
        />
      )}
      <div className="hole-hud-vignette pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative z-10 flex h-full flex-col overflow-y-auto overscroll-contain px-3 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {children}
      </div>
    </div>
  )
}
