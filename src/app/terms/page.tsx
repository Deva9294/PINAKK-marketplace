import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";
export const metadata: Metadata = { title: "Website Terms | PINAKK", description: "Important information about using the PINAKK online store." };
export default function TermsPage() {
 return <InfoPage eyebrow="PLEASE READ" title="Clear expectations for shopping with PINAKK." intro="These notes explain important points about catalogue listings, order submission and store confirmation.">
  <section className="pk-info-card"><span className="pk-info-index">01 / PRODUCT LISTINGS</span><h2>Check the product details</h2><p>Product descriptions, images, specifications, prices and stock status are provided to help you make an informed choice. Some catalogue entries may be marked indicative or require confirmation. Contact the store before ordering if any detail is unclear.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">02 / ORDERS</span><h2>Order submission and confirmation</h2><p>Submitting an order sends your request to PINAKK. The store may need to confirm availability, fulfilment details or product specifications. Keep your order number for reference and follow the status shown in your account.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">03 / PAYMENTS & SUPPORT</span><h2>Follow the checkout instructions</h2><p>Use the payment and fulfilment options actually presented during checkout. For questions about an order, payment, delivery or product, contact the store team.</p></section>
 </InfoPage>;
}
