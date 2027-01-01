import Link from "next/link";
import type { ReactNode } from "react";

type InfoPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
};

export default function InfoPage({ eyebrow, title, intro, children }: InfoPageProps) {
  return (
    <main className="pk-info-page">
      <header className="pk-info-header">
        <Link href="/" className="pk-info-brand"><span>P✦</span><b>PINAKK</b></Link>
        <nav aria-label="Main navigation">
          <Link href="/products">Shop</Link>
          <Link href="/about">About</Link>
          <Link href="/blog">Journal</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/cart" className="pk-info-bag">Shopping bag ↗</Link>
        </nav>
      </header>
      <section className="pk-info-hero">
        <span>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{intro}</p>
      </section>
      <div className="pk-info-content">{children}</div>
      <footer className="pk-info-footer">
        <div><b>PINAKK</b><p>Shop Smart, Live Better.</p></div>
        <div><Link href="/shipping">Shipping</Link><Link href="/returns">Returns & support</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
        <small>© {new Date().getFullYear()} PINAKK · Rehti, Madhya Pradesh</small>
      </footer>
    </main>
  );
}
