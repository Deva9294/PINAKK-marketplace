import type { Metadata } from "next";
import Link from "next/link";
import { Phone, MessageCircle, MapPin, Clock3 } from "lucide-react";
import InfoPage from "@/components/InfoPage";
export const metadata: Metadata = { title: "Contact PINAKK | Customer Support", description: "Contact PINAKK for product questions, order assistance and store support in Rehti, Madhya Pradesh." };
export default function ContactPage() {
 return <InfoPage eyebrow="WE'RE HERE TO HELP" title="A real person is just a message away." intro="Need help with a product, availability, an order or fulfilment? Reach the PINAKK team directly.">
  <section className="pk-info-grid pk-contact-grid">
   <a className="pk-info-card pk-contact-card" href="tel:+919685535343"><Phone/><span className="pk-info-index">CALL THE STORE</span><h2>+91 96855 35343</h2><p>Speak to the team about products and order assistance.</p><b>Call now ↗</b></a>
   <a className="pk-info-card pk-contact-card" href="https://wa.me/919685535343" target="_blank" rel="noreferrer"><MessageCircle/><span className="pk-info-index">WHATSAPP</span><h2>Message PINAKK</h2><p>Share your question or order reference for assistance.</p><b>Open WhatsApp ↗</b></a>
   <article className="pk-info-card pk-contact-card"><MapPin/><span className="pk-info-index">STORE LOCATION</span><h2>Rehti, Madhya Pradesh</h2><p>Ashish Stationery & Photocopy, Main Road, Rehti.</p><b>Contact before visiting</b></article>
   <article className="pk-info-card pk-contact-card"><Clock3/><span className="pk-info-index">AVAILABILITY</span><h2>Check with our team</h2><p>For current opening hours, stock and delivery coverage, please call or message before travelling.</p><b>We’ll help you confirm</b></article>
  </section>
 </InfoPage>;
}
