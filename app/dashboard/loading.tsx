export default function Loading() {
  return <main className="loading-shell" aria-busy="true" aria-label="Loading your journal">
    <div className="skeleton loading-title" />
    <div className="metrics">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton loading-metric" />)}</div>
    <div className="skeleton loading-chart" />
  </main>;
}
