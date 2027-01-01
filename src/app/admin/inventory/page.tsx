"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Boxes, RefreshCw, PackagePlus, IndianRupee, ShoppingCart, TrendingDown } from "lucide-react";

type Product = { _id: string; name: string; sku?: string; category: string; stock: number };
type Movement = { _id: string; productName: string; type: string; quantity: number; beforeStock: number; afterStock: number; reference?: string; note?: string; supplier?: string; invoiceNumber?: string; unitCost?: number; totalCost?: number; createdAt: string };
type InventoryData = { threshold: number; lowStock: Product[]; outOfStock: Product[]; movements: Movement[]; summary: { products: number; currentUnits: number; purchasedUnits: number; soldUnits: number; purchaseValue: number } };
const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const date = (v: string) => new Date(v).toLocaleString("en-IN");
const panel: React.CSSProperties = { background: "white", padding: 18, borderRadius: 16, border: "1px solid #e5eaf2", marginBottom: 18, boxShadow: "0 5px 22px rgba(20,35,65,.035)" };
const field: React.CSSProperties = { width: "100%", minWidth: 0, border: "1px solid #dce3ed", borderRadius: 9, padding: "11px 12px", background: "white", color: "#172033", font: "inherit", fontSize: 13 };
export default function InventoryPage() {
  const [data, setData] = useState<InventoryData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState("0");
  const [supplier, setSupplier] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [inventoryResponse, productsResponse] = await Promise.all([
        fetch("/api/admin/inventory", { cache: "no-store" }),
        fetch("/api/products?all=1&limit=100&page=1", { cache: "no-store" })
      ]);
      const [inventory, catalogue] = await Promise.all([inventoryResponse.json(), productsResponse.json()]);
      if (!inventoryResponse.ok || !inventory.ok) throw new Error(inventory.error || "Inventory could not load");
      setData(inventory);
      setProducts(catalogueResponseProducts(catalogue));
      if (!productId && catalogueResponseProducts(catalogue)[0]) setProductId(catalogueResponseProducts(catalogue)[0]._id);
    } catch (e) { setError(e instanceof Error ? e.message : "Inventory could not load"); }
    finally { setLoading(false); }
  }, [productId]);
  useEffect(() => { void load(); }, [load]);
  async function recordPurchase(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/inventory", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ productId, quantity: Number(quantity), unitCost: Number(unitCost), supplier, invoiceNumber, note }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Purchase could not be saved");
      setMessage(result.productName + ": stock updated from " + result.beforeStock + " to " + result.afterStock + ". Purchase recorded in ledger.");
      setQuantity("1"); setUnitCost("0"); setSupplier(""); setInvoiceNumber(""); setNote("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Purchase could not be saved"); }
    finally { setSaving(false); }
  }
  return <main style={{ minHeight: "100vh", background: "#f5f7fb", padding: "22px", color: "#172033", fontFamily: "Arial,sans-serif" }}>
    <div style={{ maxWidth: 1240, margin: "0 auto" }}>
      <Link href="/admin" style={{ color: "#1e40af", textDecoration: "none", fontWeight: 700, fontSize: 13 }}><ArrowLeft size={16} style={{ verticalAlign: "middle" }}/> Back to Admin</Link>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "22px 0" }}>
        <div><p style={{ color: "#ff7a00", fontWeight: 800, letterSpacing: 2, fontSize: 11, margin: "0 0 7px" }}>PINAKK · STORE OPERATIONS</p><h1 style={{ fontSize: 30, margin: "4px 0" }}>Inventory & Purchase Control</h1><p style={{ color: "#64748b", margin: 0 }}>Record incoming stock, purchase cost, supplier and every stock movement.</p></div>
        <button onClick={() => void load()} disabled={loading} style={{ border: 0, borderRadius: 10, padding: "11px 16px", background: "#1e40af", color: "white", display: "flex", gap: 8, alignItems: "center", fontWeight: 700 }}><RefreshCw size={16}/> Refresh</button>
      </header>
      {error && <p role="alert" style={{ background: "#fee2e2", padding: 12, borderRadius: 9, color: "#991b1b" }}>{error}</p>}
      {message && <p role="status" style={{ background: "#e9f8ef", padding: 12, borderRadius: 9, color: "#166534" }}>{message}</p>}
      {loading && <p>Loading store records…</p>}
      {data && <>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(175px,1fr))", gap: 12, marginBottom: 18 }}>
          {[
            { label: "Active products", value: data.summary.products, icon: <Boxes/> },
            { label: "Current stock units", value: data.summary.currentUnits, icon: <PackagePlus/> },
            { label: "Units purchased", value: data.summary.purchasedUnits, icon: <ShoppingCart/> },
            { label: "Units sold / reserved", value: data.summary.soldUnits, icon: <TrendingDown/> },
            { label: "Recorded purchase value", value: money(data.summary.purchaseValue), icon: <IndianRupee/> }
          ].map(item => <article key={item.label} style={{ ...panel, margin: 0, padding: 16 }}><span style={{ color: "#1e40af" }}>{item.icon}</span><p style={{ color: "#64748b", fontSize: 12, margin: "12px 0 5px" }}>{item.label}</p><b style={{ fontSize: 23 }}>{item.value}</b></article>)}
        </section>
        <section style={panel}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}><PackagePlus color="#1e40af"/><div><h2 style={{ margin: 0, fontSize: 19 }}>Add purchase / receive stock</h2><small style={{ color: "#64748b" }}>Only record stock that has physically arrived. This updates available inventory and saves a purchase ledger entry.</small></div></div>
          <form onSubmit={recordPurchase} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12 }}>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>Product *<select required value={productId} onChange={e => setProductId(e.target.value)} style={field}><option value="">Select product</option>{products.map(p => <option key={p._id} value={p._id}>{p.name} · Stock {p.stock}</option>)}</select></label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>Quantity received *<input required min="1" max="100000" type="number" value={quantity} onChange={e => setQuantity(e.target.value)} style={field}/></label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>Purchase cost / unit (₹) *<input required min="0" step="0.01" type="number" value={unitCost} onChange={e => setUnitCost(e.target.value)} style={field}/></label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>Supplier / vendor<input maxLength={160} value={supplier} onChange={e => setSupplier(e.target.value)} placeholder="Supplier name" style={field}/></label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>Invoice / purchase reference<input maxLength={100} value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="Bill number" style={field}/></label>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>Notes<input maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note" style={field}/></label>
            <div style={{ display: "flex", alignItems: "end" }}><button disabled={saving || !productId} style={{ width: "100%", border: 0, borderRadius: 9, padding: 12, background: "#ff7a00", color: "white", fontWeight: 800 }}>{saving ? "Saving purchase…" : "Record purchase & update stock"}</button></div>
          </form>
          <p style={{ margin: "12px 0 0", color: "#64748b", fontSize: 11 }}>Purchase total: {money(Number(quantity || 0) * Number(unitCost || 0))} · Current product stock will increase by the received quantity.</p>
        </section>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(270px,1fr))", gap: 16, marginBottom: 18 }}>
          <article style={panel}><h2 style={{ fontSize: 17, marginTop: 0 }}>Low-stock products <small style={{ color: "#64748b", fontWeight: 400 }}>· threshold {data.threshold}</small></h2>{data.lowStock.length ? data.lowStock.map(p => <p key={p._id} style={{ borderTop: "1px solid #edf0f5", padding: "9px 0", margin: 0, fontSize: 12 }}><b>{p.name}</b><span style={{ float: "right", color: "#b45309", fontWeight: 800 }}>{p.stock} left</span></p>) : <p style={{ color: "#64748b" }}>No low-stock products.</p>}</article>
          <article style={panel}><h2 style={{ fontSize: 17, marginTop: 0 }}>Out of stock <small style={{ color: "#64748b", fontWeight: 400 }}>· active products</small></h2>{data.outOfStock.length ? data.outOfStock.map(p => <p key={p._id} style={{ borderTop: "1px solid #edf0f5", padding: "9px 0", margin: 0, fontSize: 12 }}><b>{p.name}</b><span style={{ float: "right", color: "#b42318", fontWeight: 800 }}>0 units</span></p>) : <p style={{ color: "#64748b" }}>No out-of-stock products.</p>}</article>
        </section>
        <section style={{ ...panel, overflowX: "auto" }}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Complete stock movement & purchase ledger</h2>
          <table style={{ width: "100%", minWidth: 920, borderCollapse: "collapse", textAlign: "left", fontSize: 12 }}>
            <thead><tr style={{ background: "#f7f9fc", color: "#64748b" }}>{["Date","Product","Movement","Qty change","Before","After","Supplier / Ref","Unit cost","Total cost"].map(x => <th key={x} style={{ padding: 11 }}>{x}</th>)}</tr></thead>
            <tbody>{data.movements.map(m => <tr key={m._id} style={{ borderTop: "1px solid #edf0f5" }}>
              <td style={{ padding: 11, whiteSpace: "nowrap" }}>{date(m.createdAt)}</td><td><b>{m.productName}</b><small style={{ display: "block", color: "#8791a1" }}>{m.note || ""}</small></td><td>{m.type}</td>
              <td style={{ color: m.quantity > 0 ? "#168044" : "#b42318", fontWeight: 800 }}>{m.quantity > 0 ? "+" : ""}{m.quantity}</td><td>{m.beforeStock}</td><td>{m.afterStock}</td>
              <td>{m.supplier || "—"}<small style={{ display: "block", color: "#8791a1" }}>{m.invoiceNumber || m.reference || ""}</small></td>
              <td>{m.type === "restock" ? money(m.unitCost || 0) : "—"}</td><td>{m.type === "restock" ? money(m.totalCost || 0) : "—"}</td>
            </tr>)}</tbody>
          </table>
          {!data.movements.length && <p style={{ color: "#64748b" }}>Stock purchases, order reservations and adjustments will appear here.</p>}
        </section>
      </>}
    </div>
  </main>;
}
function catalogueResponseProducts(value: any): Product[] {
  return value && value.ok && Array.isArray(value.products) ? value.products : [];
}
