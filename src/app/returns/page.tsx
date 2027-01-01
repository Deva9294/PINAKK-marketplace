import type { Metadata } from "next";
import Link from "next/link";
import InfoPage from "@/components/InfoPage";
export const metadata: Metadata = { title: "Returns & Order Support | PINAKK", description: "How to contact PINAKK for help with an order, damaged item or product concern." };
export default function ReturnsPage() {
 return <InfoPage eyebrow="AFTER-SALES SUPPORT" title="Something not right? Let’s look into it." intro="Contact PINAKK with your order details so the team can understand the issue and advise on the next step.">
  <section className="pk-info-card"><span className="pk-info-index">01 / KEEP THE DETAILS</span><h2>Have your order number ready</h2><p>Share your order number, the product name and a clear description of the concern. If an item arrived damaged or differs from what you ordered, include clear photographs where possible.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">02 / CONTACT THE STORE</span><h2>Talk to the support team</h2><p>Call or message PINAKK as soon as practical after noticing an issue. The team will review the order and explain the available resolution based on the item and order circumstances.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">03 / IMPORTANT</span><h2>Confirm eligibility before sending anything back</h2><p>Do not dispatch an item or assume a refund has been approved until the store team has confirmed the next steps for your specific order.</p></section>
  <section className="pk-info-cta"><div><span>WE'RE READY TO HELP</span><h2>Tell us what happened.</h2></div><Link href="/contact">Get in touch ↗</Link></section>
 </InfoPage>;
}
