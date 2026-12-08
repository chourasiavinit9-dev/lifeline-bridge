// Two very soft decorative blobs fixed behind the page content.

/** Two very soft drifting blobs behind the content; hidden from assistive tech and from print. */
export function BackgroundBlobs() {
  return (
    <div className="background-blobs" aria-hidden="true">
      <span className="background-blobs__violet" />
      <span className="background-blobs__lime" />
    </div>
  )
}
