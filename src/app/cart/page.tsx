"use client";
import "./cart.css";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { products as demoProducts, type Product } from "@/lib/products";

type CartItem = { id: string; variantId?: string; qty: number };
type Variant = { id: string; sku?: string; attributes: Record<string,string>; price?: number; stock: number; image?: string };
type CatalogueProduct = Product & { variants?: Variant[] };

export default function CartPage() {
  const [catalogue, setCatalogue] = useState<CatalogueProduct[]>(demoProducts);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [catalogueReady, setCatalogueReady] = useState(false);

  useEffect(() => {
    let saved: CartItem[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem("pinakk-cart") || "[]");
      saved = Array.isArray(parsed) ? parsed.filter((item: any) => item && typeof item.id === "string" && Number.isInteger(item.qty) && item.qty > 0 && (!item.variantId || typeof item.variantId === "string")) : [];
      setCart(saved);
    } catch { setCart([]); localStorage.removeItem("pinakk-cart"); }
    setHydrated(true);
    if (!saved.length) { setCatalogue([]); setCatalogueReady(true); return; }
    const ids = [...new Set(saved.map(item => item.id))].slice(0, 50);
    fetch("/api/products?ids=" + encodeURIComponent(ids.join(",")), { cache: "no-store" })
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(data => {
        if (Array.isArray(data.products)) setCatalogue(data.products.map((p: any) => ({
          id: String(p._id), name: p.name, category: p.category, price: p.price, oldPrice: p.compareAtPrice,
          description: p.description, image: p.image || "", stock: p.stock,
          variants: Array.isArray(p.variants) ? p.variants.filter((v: any) => v.active !== false).map((v: any) => ({
            id: String(v._id || v.id), sku: v.sku || "", attributes: v.attributes || {},
            price: typeof v.price === "number" ? v.price : undefined, stock: Number(v.stock || 0), image: v.image || ""
          })) : []
        })));
      }).catch(() => {}).finally(() => setCatalogueReady(true));
  }, []);

  useEffect(() => { if (hydrated) localStorage.setItem("pinakk-cart", JSON.stringify(cart)); }, [cart, hydrated]);

  const items = useMemo(() => cart.map(item => {
    const product = catalogue.find(p => p.id === item.id);
    const variant = item.variantId ? product?.variants?.find(v => v.id === item.variantId) : undefined;
    const variantMissing = !!item.variantId && !variant;
    return { ...item, product, variant, variantMissing, price: variant?.price ?? product?.price ?? 0,
      stock: variant?.stock ?? (item.variantId ? 0 : product?.stock ?? 0), image: variant?.image || product?.image || "" };
  }), [cart, catalogue]);
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const hasStockIssues = items.some(item => !item.product || item.variantMissing || item.stock < item.qty);

  function update(id: string, variantId: string | undefined, delta: number) {
    const current = items.find(item => item.id === id && (item.variantId || "") === (variantId || ""));
    const max = Math.min(20, Math.max(0, current?.stock ?? 0));
    setCart(old => old.map(item => item.id === id && (item.variantId || "") === (variantId || "")
      ? { ...item, qty: Math.max(0, Math.min(max, item.qty + delta)) } : item).filter(item => item.qty > 0));
  }
  function remove(item: CartItem) {
    setCart(old => old.filter(current => !(current.id === item.id && (current.variantId || "") === (item.variantId || ""))));
  }

  if (!hydrated) return <main className="cart-page"><div className="cart-wrap"><p>Loading your shopping bag…</p></div></main>;
  return <main className="cart-page">
    <Link href="/" className="brand"><img src="/pinakk-icon.png" alt="PINAKK" /><span><b>PINAKK</b><small>SHOP SMART · LIVE BETTER</small></span></Link>
    <div className="cart-wrap">
      <Link href="/" className="back"><ArrowLeft size={16}/> Continue shopping</Link>
      <h1 className="cart-title">Your shopping bag</h1>
      {items.length === 0 ? <div className="cart-empty"><ShoppingBag size={38}/><h2>Your bag is waiting</h2><p>Find something useful for your everyday.</p><Link className="primary-btn" href="/">Explore products</Link></div> :
      <div className="cart-layout">
        <div className="cart-items">{items.map(item => <div className="cart-row" key={item.id + ":" + (item.variantId || "base")}>
          <div className="cart-thumb" style={{ backgroundImage: "url(" + item.image + ")" }}/>
          <div className="cart-desc"><small>{item.product?.category}</small><b>{item.product?.name || "Product no longer available"}</b>
            <span>{item.product ? "₹" + item.price.toLocaleString("en-IN") : "Unavailable"}</span>
            {item.variant && <small>{Object.entries(item.variant.attributes || {}).map(([key,value]) => key + ": " + value).join(" · ")}</small>}
            {(!item.product || item.variantMissing || item.stock < 1) && <small className="pa-error">{item.variantMissing ? "Selected option is no longer available" : item.product ? "Currently out of stock" : "Remove this item to continue"}</small>}
          </div>
          <div className="qty"><button aria-label="Decrease quantity" onClick={() => update(item.id, item.variantId, -1)}><Minus size={14}/></button><b>{item.qty}</b><button aria-label="Increase quantity" disabled={item.qty >= Math.min(20, item.stock)} onClick={() => update(item.id, item.variantId, 1)}><Plus size={14}/></button></div>
          <button className="remove" aria-label="Remove item" onClick={() => remove(item)}><Trash2 size={16}/></button>
        </div>)}</div>
        <aside className="summary"><h3>Order summary</h3><div><span>Subtotal</span><b>₹{total.toLocaleString("en-IN")}</b></div><div><span>Delivery</span><b>Calculated at checkout</b></div><hr/><div className="grand"><span>Estimated total</span><b>₹{total.toLocaleString("en-IN")}</b></div><p>Choose store pickup or home delivery. Pay at the store or in cash when your delivery arrives.</p>
          {hasStockIssues ? <p className="pa-error">Please remove unavailable options or reduce quantities to available stock before checkout.</p> : <Link className="primary-btn checkout" href="/checkout">Continue to checkout</Link>}
          <small className="secure-note">Online payments are currently disabled. Payment is collected at store pickup or in cash on delivery.</small>
        </aside>
      </div>}
      {!catalogueReady && items.length > 0 && <small>Refreshing product availability…</small>}
    </div>
  </main>;
}
