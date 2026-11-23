/** The Tonic logo: lowercase wordmark with a single bubble rising off the "c". */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`display display-wide relative mr-[0.5em] inline-block leading-none ${className}`}>
      tonic
      <span aria-hidden className="grad absolute -right-[0.42em] top-[0.02em] size-[0.26em] rounded-full" />
    </span>
  )
}
