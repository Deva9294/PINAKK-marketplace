"use client";

import Link from "next/link";
import { ClipboardList, MapPinned, Wallet, UserRound } from "lucide-react";

const tabs = [
  { href: "#delivery-tasks", label: "Tasks", icon: ClipboardList },
  { href: "#delivery-route", label: "Map / Route", icon: MapPinned },
  { href: "#delivery-earnings", label: "Earnings", icon: Wallet },
  { href: "#delivery-profile", label: "Profile", icon: UserRound }
];

export default function DeliveryBottomNav() {
  return <nav className="pk-app-bottom-nav pk-delivery-bottom-nav" aria-label="Delivery app navigation">
    {tabs.map(tab => { const Icon = tab.icon; return <a href={tab.href} key={tab.label}><Icon size={19}/><span>{tab.label}</span></a>; })}
  </nav>;
}
