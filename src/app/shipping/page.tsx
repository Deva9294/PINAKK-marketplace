import type { Metadata } from "next";
import Link from "next/link";
import InfoPage from "@/components/InfoPage";
export const metadata: Metadata = { title: "Shipping & Fulfilment | PINAKK", description: "Learn how to confirm pickup and delivery arrangements for PINAKK orders." };
export default function ShippingPage() {
 return <InfoPage eyebrow="ORDER FULFILMENT" title="Pickup or delivery. Know the details before you order." intro="Available fulfilment options and charges can depend on your order and delivery location.">
  <section className="pk-info-card"><span className="pk-info-index">01 / BEFORE CHECKOUT</span><h2>Review your fulfilment options</h2><p>At checkout, select store pickup or home delivery when the option is available. For delivery orders, enter the complete address and use the location pin if prompted so the destination can be identified accurately.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">02 / DELIVERY CHARGES</span><h2>Confirm the final amount</h2><p>Any delivery fee or applicable tax shown during checkout forms part of the order total. If a delivery estimate or charge is unavailable, contact the store team before placing your order.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">03 / ORDER UPDATES</span><h2>Keep your order reference handy</h2><p>After placing an order, retain the order number and check your customer account for available status updates. Contact support if you need help with an order.</p></section>
  <section className="pk-info-cta"><div><span>NEED TO CONFIRM YOUR AREA?</span><h2>Ask the store team before ordering.</h2></div><Link href="/contact">Contact support ↗</Link></section>
 </InfoPage>;
}
