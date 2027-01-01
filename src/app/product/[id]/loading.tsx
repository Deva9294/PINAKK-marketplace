export default function ProductLoading() {
  return <main style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 18px", minHeight: "75vh" }}>
    <div style={{ height: 18, width: 230, borderRadius: 8, background: "#e8edf5", marginBottom: 28, animation: "pkShimmer 1.4s infinite" }} />
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))", gap: 34 }}>
      <div style={{ aspectRatio: "1/1", borderRadius: 22, background: "linear-gradient(100deg,#eef2f7 30%,#f8fafc 50%,#eef2f7 70%)", backgroundSize: "200% 100%", animation: "pkShimmer 1.4s infinite" }} />
      <div style={{ paddingTop: 12 }}><div style={{ height: 14, width: 110, background: "#e8edf5", borderRadius: 8 }}/><div style={{ height: 34, width: "85%", background: "#e8edf5", borderRadius: 9, marginTop: 18 }}/><div style={{ height: 14, width: "100%", background: "#eef2f7", borderRadius: 8, marginTop: 22 }}/><div style={{ height: 14, width: "75%", background: "#eef2f7", borderRadius: 8, marginTop: 10 }}/><div style={{ height: 42, width: 180, background: "#e8edf5", borderRadius: 10, marginTop: 28 }}/></div>
    </div><style>{`@keyframes pkShimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>
  </main>;
}