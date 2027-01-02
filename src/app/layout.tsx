import type { Metadata, Viewport } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://pinakk-marketplace.onrender.com";
const siteName = "PINAKK";

export const viewport: Viewport = {
  themeColor: "#1E40AF",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "PINAKK – Stationery, Notebooks, School Courses, Perfumes, Belts, Nets & Tirpal",
    template: "%s | PINAKK",
  },
  description:
    "Shop stationery, copies and notebooks, MP Board and NCERT school courses, general items, perfumes, belts, net products and tirpal at PINAKK. Serving Rehti, Sehore and nearby areas.",
  applicationName: siteName,
  category: "shopping",
  alternates: {
    canonical: "/",
    languages: { "en-IN": "/", "hi-IN": "/" },
  },
  // Use the owner's original P-symbol image for browser tabs and installed-app icons.
  // Versioned URL also helps browsers refresh a previously cached placeholder favicon.
  icons: {
    icon: [
      { url: "/pinakk-icon.png?v=2", type: "image/png", sizes: "any" },
    ],
    shortcut: [
      { url: "/pinakk-icon.png?v=2", type: "image/png" },
    ],
    apple: [
      { url: "/pinakk-icon.png?v=2", type: "image/png" },
    ],
  },
  keywords: [
    "PINAKK",
    "buy stationery online",
    "school books online",
    "copy and notebook online",
    "perfume and fragrance online",
    "belts and fashion accessories",
    "agriculture shade net",
    "HDPE tirpal and tarpaulin",
    "school course books",
    "Pariksha Bodh books",
    "A4 copy paper",
    "glossy photo paper",
    "school bags",
    "tarpaulin and green net",
    "stationery shop Rehti",
    "online shopping Rehti",
    "office supplies Sehore",
    "Ashish Stationery and Photocopy",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName,
    title: "PINAKK – Shop Smart, Live Better",
    description:
      "Discover stationery, copies, school books, general items, perfumes, belts, net products and tarpaulin at PINAKK.",
    url: siteUrl,
    images: [{ url: "/pinakk-logo.png", alt: "PINAKK – Shop Smart, Live Better" }],
  },
  twitter: {
    card: "summary",
    title: "PINAKK – Shop Smart, Live Better",
    description: "Shop stationery, school books, printing supplies and everyday essentials.",
    images: ["/pinakk-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
