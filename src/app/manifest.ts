import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PINAKK Online Store",
    short_name: "PINAKK",
    description: "Shop school books, stationery, paper, bags, fragrances and utility essentials.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#f8fafc",
    theme_color: "#1e1b4b",
    lang: "en-IN",
    dir: "ltr",
    categories: ["shopping", "education", "lifestyle"],
    icons: [{ src: "/pinakk-logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }, { src: "/pinakk-logo.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }],
    shortcuts: [
      { name: "Browse products", short_name: "Products", url: "/products", icons: [{ src: "/pinakk-logo.svg", sizes: "any", type: "image/svg+xml" }] },
      { name: "My orders", short_name: "Orders", url: "/customer#orders", icons: [{ src: "/pinakk-logo.svg", sizes: "any", type: "image/svg+xml" }] },
      { name: "Shopping cart", short_name: "Cart", url: "/cart", icons: [{ src: "/pinakk-logo.svg", sizes: "any", type: "image/svg+xml" }] }
    ]
  };
}
