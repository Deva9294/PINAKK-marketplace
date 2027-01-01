import type { Metadata } from "next";
import Link from "next/link";
import InfoPage from "@/components/InfoPage";
export const metadata: Metadata = { title: "PINAKK Journal | Shopping Guides & Ideas", description: "Practical guides for stationery, school, office and everyday essentials from PINAKK." };
const articles = [
 {tag:"STATIONERY GUIDE",title:"Build a practical everyday stationery kit",copy:"Start with the essentials you actually use: a dependable notebook, pens, pencils, eraser, ruler and a folder to keep loose sheets together.",body:"A useful stationery kit is less about buying everything and more about choosing a few reliable basics. Think about your daily routine, the subjects or tasks you work on, and how you prefer to organise notes. Replace items as they run out and check sizes or specifications before ordering."},
 {tag:"SCHOOL & STUDY",title:"A simple way to organise a new school term",copy:"Make a list by subject, check the required sizes and editions, and keep frequently used supplies easy to reach.",body:"Before a new term begins, review the school’s list and separate books, notebooks, writing tools and activity materials. Confirm the exact class, board, edition and size where relevant. This helps avoid ordering an item that looks similar but is not the required one."},
 {tag:"SMART SHOPPING",title:"What to check before you buy online",copy:"Read the product description, compare specifications, check stock status and ask the store when a detail needs confirmation.",body:"Product photos are helpful, but the written details matter too. Review dimensions, material, pack size, compatibility and availability. If a listing says its price or image is indicative, contact the store to confirm the exact item and quotation before placing an order."}
];
export default function BlogPage() {
 return <InfoPage eyebrow="THE PINAKK JOURNAL" title="Small ideas for smoother everyday routines." intro="Practical notes and buying guides for school, office and home essentials.">
  <div className="pk-blog-grid">{articles.map((article,index)=><article className="pk-info-card pk-blog-card" key={article.title}><span className="pk-info-index">0{index+1} / {article.tag}</span><h2>{article.title}</h2><p>{article.copy}</p><details><summary>Read guide</summary><p>{article.body}</p></details></article>)}</div>
  <section className="pk-info-cta"><div><span>HAVE A PRODUCT QUESTION?</span><h2>We can help you check the details.</h2></div><Link href="/contact">Contact PINAKK ↗</Link></section>
 </InfoPage>;
}
