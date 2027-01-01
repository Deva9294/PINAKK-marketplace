import type { Metadata } from "next";
import Link from "next/link";
import InfoPage from "@/components/InfoPage";
export const metadata: Metadata = { title: "About PINAKK | Shop Smart, Live Better", description: "Learn about PINAKK, your everyday destination for stationery, school, office and useful lifestyle essentials." };
export default function AboutPage() {
 return <InfoPage eyebrow="THE PINAKK STORY" title="Everyday shopping, made a little simpler." intro="PINAKK brings useful essentials for school, work and home together in one easy-to-explore place.">
  <section className="pk-info-card pk-info-story"><span className="pk-info-index">01 / OUR APPROACH</span><h2>Useful things. Clear choices. Human support.</h2><p>From stationery and school books to printing paper, bags and everyday essentials, our goal is to make discovering the things you need feel straightforward. We focus on clear product information, visible availability and helpful assistance when you need a detail confirmed.</p></section>
  <section className="pk-info-grid"><article className="pk-info-card"><span className="pk-info-index">02 / WHAT YOU'LL FIND</span><h2>For school, office and everyday life.</h2><p>Explore stationery, notebooks, school-course items, paper, bags and selected general-use products. Product details and availability are shown on their individual pages.</p></article><article className="pk-info-card"><span className="pk-info-index">03 / WHERE WE SERVE</span><h2>Rooted in Rehti.</h2><p>PINAKK is associated with Ashish Stationery & Photocopy, Main Road, Rehti, Madhya Pradesh. Contact the team to confirm current pickup and delivery arrangements for your area.</p></article></section>
  <section className="pk-info-cta"><div><span>READY TO EXPLORE?</span><h2>Find something useful today.</h2></div><Link href="/products">Browse products ↗</Link></section>
 </InfoPage>;
}
