"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, RefreshCw, ShieldCheck, Store, XCircle } from "lucide-react";

type Seller = {
  _id: string; storeName: string; slug: string; supportEmail?: string; supportPhone?: string;
  status: string; commissionRate?: number; rejectionReason?: string; createdAt: string;
};
type SellerProduct = {
  _id: string; name: string; slug: string; category: string; description: string; price: number;
  stock: number; active: boolean; sellerApprovalStatus: string; sellerReviewNote?: string;
  sellerId?: { storeName?: string; slug?: string; supportEmail?: string; supportPhone?: string; status?: string };
  createdAt: string;
};
const panel: React.CSSProperties = { background: "#fff", border: "1px solid #e5eaf2", borderRadius: 16, padding: 18, marginBottom: 16 };
const field: React.CSSProperties = { border: "1px solid #d5dce8", borderRadius: 9, padding: "9px 11px", font: "inherit", minWidth: 0, color: "#172033", background: "#fff" };
const button: React.CSSProperties = { border: 0, borderRadius: 9, padding: "9px 13px", color: "#fff", background: "#1e40af", fontWeight: 700, cursor: "pointer" };

export default function SellerReviewPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<"sellers" | "products">("sellers");
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [commission, setCommission] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setError("");
    const [sellerResponse, productResponse] = await Promise.all([
      fetch("/api/admin/sellers?status=pending_review&limit=100", { cache: "no-store" }),
      fetch("/api/admin/seller-products?status=pending_review&limit=100", { cache: "no-store" })
    ]);
    const [sellerData, productData] = await Promise.all([sellerResponse.json(), productResponse.json()]);
    if (!sellerResponse.ok || !sellerData.ok) throw new Error(sellerData.error || "Seller applications could not load");
    if (!productResponse.ok || !productData.ok) throw new Error(productData.error || "Seller products could not load");
    setSellers(sellerData.sellers || []);
    setProducts(productData.products || []);
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/session", { cache: "no-store" }).then(r => r.json()).then(async data => {
      if (!alive) return;
      setAuthenticated(!!data.authenticated);
      if (data.authenticated) await load();
    }).catch(() => { if (alive) setError("Could not verify admin session."); })
      .finally(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, [load]);

  async function reviewSeller(seller: Seller, status: "approved" | "rejected" | "suspended") {
    const rejectionReason = notes[seller._id]?.trim() || "";
    if (status === "rejected" && !rejectionReason) { setError("Enter a reason before rejecting a seller."); return; }
    const rawCommission = commission[seller._id];
    const commissionRate = rawCommission === undefined || rawCommission === "" ? undefined : Number(rawCommission);
    if (commissionRate !== undefined && (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100)) { setError("Commission must be between 0 and 100%."); return; }
    setBusy(seller._id); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/sellers", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ sellerId: seller._id, status, rejectionReason, commissionRate }) });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Seller review failed");
      setMessage(seller.storeName + " " + status + ".");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Seller review failed"); }
    finally { setBusy(""); }
  }

  async function reviewProduct(product: SellerProduct, status: "approved" | "rejected") {
    const reviewNote = notes[product._id]?.trim() || "";
    if (status === "rejected" && !reviewNote) { setError("Enter a reason before rejecting a product."); return; }
    setBusy(product._id); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/seller-products", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ productId: product._id, status, reviewNote }) });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Product review failed");
      setMessage(product.name + " " + status + (status === "approved" ? " and published." : "."));
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Product review failed"); }
    finally { setBusy(""); }
  }

  if (checking) return <main style={{ padding: 28, color: "#172033" }}>Checking admin session…</main>;
  if (!authenticated) return <main style={{ maxWidth: 650, margin: "50px auto", padding: 24, color: "#172033" }}><h1>Admin sign-in required</h1><p>Sign in to PINAKK admin before reviewing seller applications or products.</p><Link href="/admin" style={{ color: "#1e40af", fontWeight: 700 }}>Open admin login</Link></main>;

  return <main style={{ minHeight: "100vh", background: "#f5f7fb", color: "#172033", padding: 20, fontFamily: "Arial,sans-serif" }}>
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <Link href="/admin" style={{ display: "inline-flex", gap: 7, alignItems: "center", color: "#1e40af", textDecoration: "none", fontWeight: 700, fontSize: 13 }}><ArrowLeft size={16}/> Admin dashboard</Link>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "22px 0" }}>
        <div><p style={{ color: "#ff7a00", fontWeight: 800, letterSpacing: 2, fontSize: 11, margin: "0 0 6px" }}>PINAKK · MARKETPLACE OPERATIONS</p><h1 style={{ fontSize: 29, margin: "4px 0" }}>Seller & product review</h1><p style={{ color: "#64748b", margin: 0 }}>Only approved sellers and approved products can be published.</p></div>
        <button onClick={() => void load()} style={{ ...button, display: "inline-flex", alignItems: "center", gap: 7 }}><RefreshCw size={15}/> Refresh queue</button>
      </header>
      {error && <p role="alert" style={{ background: "#fee2e2", color: "#991b1b", padding: 12, borderRadius: 10 }}>{error}</p>}
      {message && <p role="status" style={{ background: "#dcfce7", color: "#166534", padding: 12, borderRadius: 10 }}>{message}</p>}
      <nav style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <button onClick={() => setTab("sellers")} style={{ ...button, background: tab === "sellers" ? "#1e40af" : "#64748b" }}><Store size={15} style={{ verticalAlign: "middle", marginRight: 6 }}/>Seller applications ({sellers.length})</button>
        <button onClick={() => setTab("products")} style={{ ...button, background: tab === "products" ? "#1e40af" : "#64748b" }}>Product approvals ({products.length})</button>
      </nav>
      {tab === "sellers" ? sellers.length === 0 ? <section style={panel}>No pending seller applications.</section> : sellers.map(seller => <section key={seller._id} style={panel}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><div><h2 style={{ margin: "0 0 6px", fontSize: 19 }}>{seller.storeName}</h2><p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>/{seller.slug} · {seller.supportEmail || "No email"} · {seller.supportPhone || "No phone"}</p><small style={{ color: "#64748b" }}>Applied {new Date(seller.createdAt).toLocaleString("en-IN")}</small></div><span style={{ color: "#92400e", background: "#fef3c7", padding: "6px 10px", borderRadius: 20, fontWeight: 800, height: "fit-content", fontSize: 11 }}>PENDING REVIEW</span></div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14, alignItems: "end" }}><label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 700 }}>Commission (%)<input type="number" min="0" max="100" step="0.01" placeholder="Use existing" value={commission[seller._id] ?? ""} onChange={e => setCommission(v => ({ ...v, [seller._id]: e.target.value }))} style={{ ...field, width: 145 }}/></label><label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 700, flex: "1 1 240px" }}>Rejection reason (required to reject)<input value={notes[seller._id] ?? ""} onChange={e => setNotes(v => ({ ...v, [seller._id]: e.target.value }))} style={field} maxLength={500}/></label><button disabled={!!busy} onClick={() => void reviewSeller(seller, "approved")} style={{ ...button, background: "#15803d", opacity: busy ? .6 : 1 }}><CheckCircle2 size={15} style={{ verticalAlign: "middle", marginRight: 5 }}/>Approve</button><button disabled={!!busy} onClick={() => void reviewSeller(seller, "rejected")} style={{ ...button, background: "#b42318" }}><XCircle size={15} style={{ verticalAlign: "middle", marginRight: 5 }}/>Reject</button></div>
      </section>) : products.length === 0 ? <section style={panel}>No pending seller products.</section> : products.map(product => <section key={product._id} style={panel}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><div style={{ flex: "1 1 300px" }}><h2 style={{ margin: "0 0 6px", fontSize: 19 }}>{product.name}</h2><p style={{ margin: "0 0 6px", color: "#64748b", fontSize: 13 }}>{product.sellerId?.storeName || "Seller"} · {product.category} · ₹{Number(product.price).toLocaleString("en-IN")} · Stock {product.stock}</p><p style={{ margin: 0, fontSize: 13 }}>{product.description}</p><small style={{ color: "#64748b" }}>SKU URL: {product.slug} · {product.sellerId?.supportEmail || ""}</small></div><span style={{ color: "#92400e", background: "#fef3c7", padding: "6px 10px", borderRadius: 20, fontWeight: 800, height: "fit-content", fontSize: 11 }}>PENDING REVIEW</span></div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}><input aria-label={"Review note for " + product.name} placeholder="Rejection reason (required to reject)" value={notes[product._id] ?? ""} onChange={e => setNotes(v => ({ ...v, [product._id]: e.target.value }))} style={{ ...field, flex: "1 1 260px" }} maxLength={500}/><button disabled={!!busy} onClick={() => void reviewProduct(product, "approved")} style={{ ...button, background: "#15803d" }}><CheckCircle2 size={15} style={{ verticalAlign: "middle", marginRight: 5 }}/>Approve & publish</button><button disabled={!!busy} onClick={() => void reviewProduct(product, "rejected")} style={{ ...button, background: "#b42318" }}><XCircle size={15} style={{ verticalAlign: "middle", marginRight: 5 }}/>Reject</button></div>
      </section>)}
      <section style={{ ...panel, color: "#64748b", fontSize: 12 }}><ShieldCheck size={16} style={{ verticalAlign: "middle", marginRight: 6 }}/>All actions use the existing admin-authenticated APIs. Rejected products remain unpublished; seller and product review queues are read from MongoDB.</section>
    </div>
  </main>;
}
