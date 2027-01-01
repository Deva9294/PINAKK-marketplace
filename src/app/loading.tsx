export default function Loading() {
  return (
    <main aria-label="Loading PINAKK" style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24, background: "#f8fafc" }}>
      <div style={{ width: "min(100%,420px)", textAlign: "center", color: "#1e40af" }}>
        <div style={{ width: 62, height: 62, margin: "0 auto 18px", borderRadius: 20, background: "#1e40af", color: "#fff", display: "grid", placeItems: "center", fontSize: 30, fontWeight: 900, animation: "pkLoaderPulse 1.2s ease-in-out infinite" }}>P✦</div>
        <strong style={{ letterSpacing: 2 }}>PINAKK</strong>
        <p style={{ color: "#64748b", fontSize: 13 }}>Getting everything ready…</p>
        <div style={{ height: 4, background: "#dbeafe", borderRadius: 99, overflow: "hidden", marginTop: 18 }}><div style={{ height: "100%", width: "38%", background: "#ff7a00", borderRadius: 99, animation: "pkLoaderBar 1.5s ease-in-out infinite" }} /></div>
      </div>
      <style>{`@keyframes pkLoaderPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.94);opacity:.72}}@keyframes pkLoaderBar{0%{transform:translateX(-110%)}100%{transform:translateX(300%)}}`}</style>
    </main>
  );
}
