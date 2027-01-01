"use client";

import Link from "next/link";
import { Home, Grid2X2, Package, ShoppingBag, UserRound } from "lucide-react";

const tabs = [
  { href: "/", label: "Home", icon: Home },
  { href: "/products", label: "Categories", icon: Grid2X2 },
  { href: "/customer#orders", label: "Orders", icon: Package },
  { href: "/cart", label: "Cart", icon: ShoppingBag },
  { href: "/customer#profile", label: "Profile", icon: UserRound }
];

export default function CustomerBottomNav() {
  return <nav className="pk-app-bottom-nav" aria-label="Customer app navigation">
    {tabs.map(tab => { const Icon = tab.icon; return <Link href={tab.href} key={tab.label}><Icon size={19}/><span>{tab.label}</span></Link>; })}
  </nav>;
}
