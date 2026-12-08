// Decorative lime waveform strip; its bars move only while dictation is really listening.

const WAVEFORM_BAR_COUNT = 24

/** Decorative bars; they animate only while dictation is really listening. */
export function WaveformStrip({ isActive }: Readonly<{ isActive: boolean }>) {
  return (
    <div
      className={`card card--wave surface-lime${isActive ? ' is-active' : ''}`}
      aria-hidden="true"
    >
      {Array.from({ length: WAVEFORM_BAR_COUNT }, (_, index) => (
        <span key={index} className="wave-bar" />
      ))}
    </div>
  )
}
