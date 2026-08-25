export default function HomePage() {
  return (
    <main style={{ padding: "var(--space-8)" }}>
      <h1
        style={{
          fontSize: "var(--text-3xl)",
          fontWeight: "var(--weight-bold)",
          letterSpacing: "var(--tracking-tight)",
        }}
      >
        Tally
      </h1>
      <p style={{ color: "var(--text-secondary)", marginTop: "var(--space-2)" }}>
        Setup complete. Design tokens are live.
      </p>
    </main>
  );
}
