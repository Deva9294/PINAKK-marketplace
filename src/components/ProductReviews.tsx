"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";

type Review = { _id: string; customerName: string; rating: number; title?: string; comment?: string; verifiedPurchase: boolean; createdAt: string };
type OrderOption = { _id: string; orderNumber: string; createdAt: string };

export default function ProductReviews({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [average, setAverage] = useState(0);
  const [count, setCount] = useState(0);
  const [orders, setOrders] = useState<OrderOption[]>([]);
  const [rating, setRating] = useState(5);
  const [orderId, setOrderId] = useState("");
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [r, o] = await Promise.all([
      fetch("/api/reviews?productId=" + encodeURIComponent(productId), { cache: "no-store" }),
      fetch("/api/account/orders", { cache: "no-store" })
    ]);
    if (r.ok) {
      const data = await r.json();
      setReviews(data.reviews || []); setAverage(Number(data.average || 0)); setCount(Number(data.count || 0));
    }
    if (o.ok) {
      const data = await o.json();
      const eligible = (data.orders || []).filter((order: any) => order.status === "delivered" && (order.items || []).some((item: any) => String(item.productId) === productId));
      setOrders(eligible.map((order: any) => ({ _id: String(order._id), orderNumber: order.orderNumber, createdAt: order.createdAt })));
    }
  }
  useEffect(() => { void load(); }, [productId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, orderId, rating, title, comment }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Review could not be saved");
      setMessage("Thanks! Your verified review is published.");
      setTitle(""); setComment(""); setOrderId("");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Please try again"); }
    finally { setBusy(false); }
  }

  return <section className="pk-detail-section pk-reviews" id="product-reviews">
    <div className="pk-detail-section-heading"><span>REAL CUSTOMER FEEDBACK</span><h2>Ratings & reviews</h2></div>
    <div className="pk-review-summary"><strong>{count ? average.toFixed(1) : "—"}</strong><span aria-label={count ? average.toFixed(1) + " out of 5 stars" : "No ratings yet"}>{"★".repeat(Math.round(average))}{"☆".repeat(5 - Math.round(average))}</span><small>{count ? count + " verified review" + (count === 1 ? "" : "s") : "No reviews yet"}</small></div>
    {reviews.length > 0 ? <div className="pk-review-list">{reviews.map(review => <article key={review._id}><div><b>{review.customerName}</b><span>{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</span><small>{review.verifiedPurchase ? "✓ Verified purchase" : ""} · {new Date(review.createdAt).toLocaleDateString("en-IN")}</small></div>{review.title && <strong>{review.title}</strong>}{review.comment && <p>{review.comment}</p>}</article>)}</div> : <p className="pk-detail-note">No customer reviews yet. Only customers with a delivered order can leave a verified review.</p>}
    {orders.length > 0 ? <form className="pk-review-form" onSubmit={submit}>
      <h3>Share your experience</h3>
      <label>Delivered order<select value={orderId} onChange={e=>setOrderId(e.target.value)} required><option value="">Choose your order</option>{orders.map(o=><option key={o._id} value={o._id}>{o.orderNumber}</option>)}</select></label>
      <label>Rating<select value={rating} onChange={e=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} star{n>1?"s":""}</option>)}</select></label>
      <label>Review title<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={100} placeholder="What stood out?" /></label>
      <label>Your review<textarea value={comment} onChange={e=>setComment(e.target.value)} maxLength={1200} rows={4} placeholder="Share useful details about the product…" /></label>
      <button type="submit" disabled={busy || !orderId || (!title.trim() && !comment.trim())}>{busy ? "Submitting…" : "Submit verified review"}</button>
      {message && <p role="status">{message}</p>}
    </form> : <p className="pk-review-signin">Have you received this product? Sign in to your customer account after the order is marked delivered to review it.</p>}
  </section>;
}
