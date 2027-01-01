import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";
export const metadata: Metadata = { title: "Privacy Information | PINAKK", description: "Privacy information for PINAKK customers and website visitors." };
export default function PrivacyPage() {
 return <InfoPage eyebrow="YOUR INFORMATION" title="Privacy matters." intro="PINAKK uses information you provide to operate the store, process orders and respond to support requests.">
  <section className="pk-info-card"><span className="pk-info-index">01 / INFORMATION YOU PROVIDE</span><h2>Account and order details</h2><p>When you create an account, place an order or contact support, you may provide details such as your name, phone number, email address, delivery address and order information.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">02 / HOW INFORMATION IS USED</span><h2>To provide the service</h2><p>Information is used to manage accounts, fulfil and update orders, support delivery or pickup, prevent misuse and respond to customer enquiries.</p></section>
  <section className="pk-info-card"><span className="pk-info-index">03 / QUESTIONS</span><h2>Ask us about your information</h2><p>For privacy-related questions or requests, contact the PINAKK team using the contact details on our Contact page.</p></section>
 </InfoPage>;
}
