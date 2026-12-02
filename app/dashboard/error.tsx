"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="auth-shell"><section className="panel auth-card">
    <h1>Journal unavailable</h1>
    <p className="muted">Your journal could not be loaded.</p>
    <button className="button primary" onClick={reset}>Try again</button>
  </section></main>;
}
