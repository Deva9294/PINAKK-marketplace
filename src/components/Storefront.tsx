"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  ShoppingBag, Search, ArrowUpRight, Truck, ShieldCheck, Headphones,
  Plus, CheckCircle2, Menu, UserRound, Heart, BookOpen, Pencil,
  Briefcase, Gift, Home, PackageCheck, Phone, MapPin, Tag, Grid3X3,
  Store, X, Sparkles, ArrowRight, ArrowLeft, Mail
} from "lucide-react";
import type { Product } from "@/lib/products";
import { catalogueCategories, type CatalogueCategory } from "@/lib/catalogue";

type CartItem = { id: string; qty: number };
type StoreProduct = Product & { createdAt?: string };
type HeroSlide = { _id?: string; eyebrow: string; title: string; copy: string; cta?: string; buttonLabel?: string; link?: string; image: string; mobileImage?: string; alt: string; tone: string };

const slides: HeroSlide[] = [
  {
    eyebrow: "MADE FOR EVERYDAY DISCOVERIES",
    title: "Everyday essentials. A more considered way to shop.",
    copy: "Discover useful finds for school, work and home — thoughtfully brought together, with clear prices and real-time availability.",
    cta: "Explore the collection",
    image: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1800&q=85",
    alt: "Students learning together in a bright classroom",
    tone: "sand"
  },
  {
    eyebrow: "PAPER, PRINT & CREATE",
    title: "Make room for your next big idea.",
    copy: "Find A4 copier paper, glossy sheets, notebooks and useful office supplies.",
    cta: "Shop paper essentials",
    image: "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?auto=format&fit=crop&w=1800&q=85",
    alt: "Paper and stationery arranged on a desk",
    tone: "lavender"
  },
  {
    eyebrow: "READY FOR THE EVERYDAY",
    title: "Useful finds, chosen well.",
    copy: "From school bags and accessories to tarpaulin, nets and daily-use products.",
    cta: "Find your essentials",
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1800&q=85",
    alt: "Backpack and everyday carry essentials",
    tone: "mint"
  }
];

const categoryIconMap: Record<string, typeof Pencil> = {
  "Stationery": Pencil,
  "Copy & Notebook": BookOpen,
  "School Courses & Books": BookOpen,
  "General Items": Store,
  "Perfume & Fragrance": Gift,
  "Belt & Fashion Accessories": Briefcase,
  "Net Products": Grid3X3,
  "Tirpal & Tarpaulin": Home
};


function Brand() {
  return (
    <Link href="/" className="pk-brand" aria-label="PINAKK home">
      <Image src="/pinakk-logo.png" alt="PINAKK — Shop Smart, Live Better" width={205} height={66} priority className="pk-brand-image" />
    </Link>
  );
}

export default function Storefront() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [notice, setNotice] = useState("");
  const [catalogue, setCatalogue] = useState<StoreProduct[]>([]);
  const [categoryRecords, setCategoryRecords] = useState<CatalogueCategory[]>(catalogueCategories);
  const [catalogueSource, setCatalogueSource] = useState<"unavailable" | "database">("unavailable");
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const [adminSlides, setAdminSlides] = useState<HeroSlide[] | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);

  useEffect(() => {
    try {
      const savedCart = JSON.parse(localStorage.getItem("pinakk-cart") || "[]");
      const savedWishlist = JSON.parse(localStorage.getItem("pinakk-wishlist") || "[]");
      setCart(Array.isArray(savedCart) ? savedCart.filter((item: any) => item && typeof item.id === "string" && Number.isInteger(item.qty) && item.qty > 0) : []);
      setWishlist(Array.isArray(savedWishlist) ? savedWishlist.filter((id: unknown) => typeof id === "string") : []);
    } catch {}
    fetch("/api/account/wishlist", { cache: "no-store" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (Array.isArray(data?.items)) {
          const ids = data.items.map((item: any) => String(item._id));
          setWishlist(ids);
          localStorage.setItem("pinakk-wishlist", JSON.stringify(ids));
        }
      })
      .catch(() => {});
    fetch("/api/banners", { cache: "no-store" })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        if (Array.isArray(data.banners)) {
          setSlide(0);
          setAdminSlides(data.banners.map((b: any, index: number) => ({
            _id: String(b._id), eyebrow: b.eyebrow || "FEATURED AT PINAKK",
            title: b.title || "Discover something useful.",
            copy: b.subtitle || "", buttonLabel: b.buttonLabel || "Explore collection",
            link: b.link || "/products", image: b.image, mobileImage: b.mobileImage || "",
            alt: b.alt || "PINAKK featured collection", tone: ["sand","lavender","mint","blue"][index % 4]
          })));
        }
      })
      .catch(() => setAdminSlides(null));
    fetch("/api/categories", { cache: "no-store" }).then(r => r.ok ? r.json() : Promise.reject()).then(data => { if (Array.isArray(data.categories)) setCategoryRecords(data.categories.filter((c: CatalogueCategory) => c.active !== false)); }).catch(() => setCategoryRecords(catalogueCategories));
    fetch("/api/products")
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        if (Array.isArray(data.products)) {
          setCatalogue(data.products.map((p: any) => ({
            id: String(p._id), slug: p.slug, name: p.name, category: p.category, price: p.price, createdAt: p.createdAt,
            oldPrice: p.compareAtPrice, description: p.description,
            image: p.image || "/pinakk-icon.png",
            stock: p.stock, subcategory: p.subcategory || "", tags: Array.isArray(p.tags) ? p.tags : [], badge: undefined
          })));
          setCatalogueSource("database");
        }
      })
      .catch(() => setCatalogueSource("unavailable"))
      .finally(() => setCatalogueLoading(false));
  }, []);

  useEffect(() => { localStorage.setItem("pinakk-cart", JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem("pinakk-wishlist", JSON.stringify(wishlist)); }, [wishlist]);
  const heroSlides = adminSlides && adminSlides.length > 0 ? adminSlides : slides;
  useEffect(() => {
    if (heroSlides.length < 2) return;
    const timer = setInterval(() => setSlide(s => (s + 1) % heroSlides.length), 6500);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const availableCategories = ["All", ...categoryRecords.map(item => item.name)];
  const selectedCategorySlug = categoryRecords.find(item => item.name === category)?.slug;
  const filtered = useMemo(
    () => catalogue.filter(p =>
      (category === "All" || p.category === category || (!!selectedCategorySlug && !!p.slug && p.slug.startsWith(selectedCategorySlug + "-"))) &&
      (p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.category.toLowerCase().includes(query.toLowerCase()) ||
        (p.description || "").toLowerCase().includes(query.toLowerCase()) ||
        (p.subcategory || "").toLowerCase().includes(query.toLowerCase()))
    ),
    [query, category, selectedCategorySlug, catalogue]
  );
  const suggestions = useMemo(
    () => query.trim() ? catalogue.filter(p => (p.name + " " + (p.subcategory || "")).toLowerCase().includes(query.toLowerCase())).slice(0, 5) : [],
    [query, catalogue]
  );

  function add(p: Product) {
    const limit = Math.min(20, Math.max(0, Math.floor(p.stock || 0)));
    const existing = cart.find(item => item.id === p.id);
    if (limit < 1) {
      setNotice("This product is currently out of stock");
      setTimeout(() => setNotice(""), 2200);
      return;
    }
    if ((existing?.qty || 0) >= limit) {
      setNotice("Only " + limit + " available in stock");
      setTimeout(() => setNotice(""), 2200);
      return;
    }
    setCart(old => {
      const found = old.find(x => x.id === p.id);
      return found ? old.map(x => x.id === p.id ? { ...x, qty: Math.min(limit, x.qty + 1) } : x) : [...old, { id: p.id, qty: 1 }];
    });
    setNotice(p.name + " added to your bag");
    setTimeout(() => setNotice(""), 2200);
  }
  function chooseCategory(value: string) {
    setCategory(value);
    setQuery("");
    setMobileMenu(false);
    document.getElementById("pk-products")?.scrollIntoView({ behavior: "smooth" });
  }
  function goToNewArrivals() {
    setCategory("All");
    setQuery("");
    setMobileMenu(false);
    document.getElementById("pk-new-arrivals")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function toggleWish(id: string) {
    const removing = wishlist.includes(id);
    setWishlist(old => removing ? old.filter(x => x !== id) : [...old, id]);
    setNotice(removing ? "Removed from wishlist" : "Saved to wishlist");
    setTimeout(() => setNotice(""), 1800);
    try {
      const response = await fetch("/api/account/wishlist", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: id, action: removing ? "remove" : "add" })
      });
      if (response.status === 401) return; // Guest wishlist remains on this device.
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Wishlist sync failed");
      if (Array.isArray(result.ids)) setWishlist(result.ids);
    } catch {
      setNotice("Saved on this device; account sync could not complete");
      setTimeout(() => setNotice(""), 2400);
    }
  }

  const active = heroSlides[slide % heroSlides.length];
  const activeCategory = categoryRecords.find(item => item.name === category);
  const categoryTiles = categoryRecords.map(item => ({
    title: item.name,
    sub: item.description,
    filter: item.name,
    image: item.image,
    icon: categoryIconMap[item.name] || PackageCheck,
    productCount: catalogue.filter(p => p.category === item.name || (!!p.slug && p.slug.startsWith(item.slug + "-"))).length
  }));
  const dealPicks = useMemo(() => catalogue.filter(p => p.stock > 0 && !!p.oldPrice && p.oldPrice > p.price).sort((a, b) => ((b.oldPrice! - b.price) / b.oldPrice!) - ((a.oldPrice! - a.price) / a.oldPrice!)).slice(0, 8), [catalogue]);
  const newArrivals = useMemo(() => [...catalogue].filter(p => p.stock > 0).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()).slice(0, 8), [catalogue]);
  const categoryShowcases = categoryRecords
    .map(item => ({
      ...item,
      productCount: catalogue.filter(p => p.category === item.name || (!!p.slug && p.slug.startsWith(item.slug + "-"))).length,
      products: catalogue.filter(p => p.category === item.name || (!!p.slug && p.slug.startsWith(item.slug + "-"))).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)).slice(0, 4)
    }))
    .filter(item => item.products.length > 0);

  return (
    <main className="pinakk-store">
      <div className="pk-announcement">
        <div><Sparkles size={13} /><span>Everyday essentials, thoughtfully brought together</span></div>
        <div className="pk-announcement-links"><a href="tel:9685535343">Need help? 96855 35343</a><span>Serving Rehti & nearby areas</span></div>
      </div>

      <header className="pk-header">
        <button className="pk-menu-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation">
          {mobileMenu ? <X /> : <Menu />}
        </button>
        <Brand />
        <div className="pk-search-area">
          <form className="pk-search" role="search" onSubmit={e => {
            e.preventDefault();
            document.getElementById("pk-products")?.scrollIntoView({ behavior: "smooth" });
            setSearchFocused(false);
          }}>
            <Search size={19} />
            <input value={query} onFocus={() => setSearchFocused(true)} onChange={e => setQuery(e.target.value)} placeholder="What are you looking for today?" aria-label="Search products" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={16} /></button>}
            <button type="submit" aria-label="Submit search"><ArrowUpRight size={19} /></button>
          </form>
          {searchFocused && suggestions.length > 0 && (
            <div className="pk-suggestions">
              {suggestions.map(p => <button key={p.id} onClick={() => {
                setQuery(p.name); setSearchFocused(false);
                document.getElementById("pk-products")?.scrollIntoView({ behavior: "smooth" });
              }}><Search size={14} />{p.name}<span>₹{p.price.toLocaleString("en-IN")}</span></button>)}
            </div>
          )}
        </div>
        <Link className="pk-sell-header" href="https://wa.me/919685535343?text=I%20want%20to%20join%20PINAKK%20as%20a%20seller"><Store size={16}/><span>Sell on PINAKK</span></Link>
        <Link className="pk-action-link" href="/customer"><UserRound /><span>Account</span></Link>
        <Link className="pk-action-link pk-wishlist-link" href="/wishlist"><Heart /><span>Saved</span>{wishlist.length > 0 && <b>{wishlist.length}</b>}</Link>
        <Link className="pk-bag-link" href="/cart"><ShoppingBag /><span>Bag</span><b>{count}</b></Link>
      </header>

      <nav className={mobileMenu ? "pk-navigation is-open" : "pk-navigation"} aria-label="Main navigation">
        <div className="pk-nav-inner">
          <button onClick={() => chooseCategory("All")}><Grid3X3 size={15} /> Explore all</button>
          {categoryRecords.map(item =>
            <button key={item.slug} onClick={() => chooseCategory(item.name)}>{item.name}</button>
          )}
          <button className="pk-offers-link" onClick={goToNewArrivals}><Tag size={14} /> Just arrived</button>
        </div>
      </nav>

      <section className="pk-hero" aria-label="Featured collections">
        <div key={"hero-copy-" + slide} className={"pk-hero-copy pk-hero-enter " + active.tone}>
          <span className="pk-eyebrow"><i />{active.eyebrow}</span>
          <h1>{active.title}</h1>
          <p>{active.copy}</p>
          <Link href={active.link || "/products"} className="pk-hero-cta">{active.buttonLabel || active.cta || "Explore collection"}<ArrowRight size={17} /></Link>
          <div className="pk-hero-pagination">
            <button type="button" onClick={() => setSlide(s => (s - 1 + heroSlides.length) % heroSlides.length)} aria-label="Previous hero slide"><ArrowLeft size={15}/></button>
            {heroSlides.map((item, i) => <button key={item._id || item.title + i} onClick={() => setSlide(i)} className={i === slide ? "active" : ""} aria-label={"Show hero slide " + (i + 1)} />)}
            <button type="button" onClick={() => setSlide(s => (s + 1) % heroSlides.length)} aria-label="Next hero slide"><ArrowRight size={15}/></button>
            <span>{slide + 1} <i>/</i> {heroSlides.length}</span>
          </div>
        </div>
        <div key={"hero-visual-" + slide} className="pk-hero-visual pk-hero-visual-enter">
          <Image key={active.image + (active.mobileImage || "")} src={active.image} alt={active.alt} fill priority sizes="(max-width: 700px) 100vw, 58vw" style={{objectFit:"cover",objectPosition:"center"}} />
          {active.mobileImage && <img className="pk-hero-mobile-image" src={active.mobileImage} alt={active.alt} />}
          <div className="pk-hero-sticker"><span>PINAKK</span><b>Good finds<br />live here.</b><Sparkles size={20} /></div>
        </div>
      </section>

      <section className="pk-promise-row" aria-label="Shopping benefits">
        <div><ShieldCheck /><span><b>Selected with care</b><small>Useful products for real life</small></span></div>
        <div><Truck /><span><b>Local convenience</b><small>Pickup and delivery options</small></span></div>
        <div><Headphones /><span><b>Friendly support</b><small>Talk to our team when needed</small></span></div>
        <div><PackageCheck /><span><b>Easy checkout</b><small>Simple and secure ordering</small></span></div>
      </section>

      <section className="pk-marketplace-strip" aria-label="Marketplace benefits">
        <div><span className="pk-marketplace-icon"><ShieldCheck /></span><span><b>Trusted shopping</b><small>Clear product and seller information</small></span></div>
        <div><span className="pk-marketplace-icon"><Truck /></span><span><b>Track every order</b><small>Order updates from dispatch to delivery</small></span></div>
        <div><span className="pk-marketplace-icon"><PackageCheck /></span><span><b>Easy return requests</b><small>Eligible items covered by our policy</small></span></div>
        <div><span className="pk-marketplace-icon"><Headphones /></span><span><b>Help when you need it</b><small>Reach the PINAKK support team</small></span></div>
      </section>

      <section className="pk-quick-discovery" aria-label="Quick category discovery">
        <div className="pk-quick-discovery-head">
          <div><span className="pk-kicker">START WITH WHAT YOU NEED</span><h2>Shop your way</h2></div>
          <Link href="/products">Explore all products <ArrowUpRight size={15}/></Link>
        </div>
        <div className="pk-quick-discovery-list">
          {categoryTiles.slice(0, 6).map((item, i) => {
            const Icon = item.icon;
            return <button key={item.title} onClick={() => chooseCategory(item.filter)}>
              <span className={"pk-quick-icon pk-quick-icon-" + (i % 4)}><Icon size={19}/></span>
              <span><b>{item.title}</b><small>{item.productCount ? item.productCount + " products" : "Explore now"}</small></span>
              <ArrowUpRight size={15}/>
            </button>;
          })}
        </div>
      </section>

      <section className="pk-section pk-categories" aria-labelledby="pk-category-title">
        <div className="pk-section-heading">
          <div><span className="pk-kicker">A GOOD PLACE TO START</span><h2 id="pk-category-title">Find what fits your everyday.</h2><p>Explore by category, discover something useful, and shop with confidence.</p></div>
          <button onClick={() => chooseCategory("All")}>All collections <ArrowUpRight size={17} /></button>
        </div>
        <div className="pk-category-grid">
          {categoryTiles.map((item, i) => {
            const Icon = item.icon;
            return <button className={"pk-category-card pk-cat-" + (i % 4)} key={item.title} onClick={() => chooseCategory(item.filter)}>
              <span className="pk-category-photo"><Image src={item.image || "/pinakk-icon.png"} alt="" fill unoptimized sizes="(max-width: 700px) 42vw, 22vw" style={{ objectFit: "cover" }} /><i><Icon size={16} /></i></span>
              <span className="pk-category-info"><b>{item.title}</b><small>{item.productCount ? item.productCount + " products available" : "Explore collection"}</small></span><ArrowUpRight className="pk-category-arrow" size={18} />
            </button>;
          })}
        </div>
        {activeCategory && (
          <div className="pk-subcategory-panel">
            <div className="pk-subcategory-heading"><b>Browse {activeCategory.name}</b><span>{(activeCategory.subcategories || []).length} subcategories</span></div>
            <div className="pk-subcategory-list">
              {(activeCategory.subcategories || []).map(item => (
                <button key={item} onClick={() => { setQuery(item); document.getElementById("pk-products")?.scrollIntoView({ behavior: "smooth" }); }}>
                  <span><Image src={activeCategory.image || "/pinakk-icon.png"} alt={activeCategory.name + " illustrative category"} fill unoptimized sizes="64px" style={{ objectFit: "cover" }} /></span>
                  <b>{item}</b><ArrowUpRight size={14} />
                </button>
              ))}
            </div>
            {!!activeCategory.items?.length && <div className="pk-category-item-list"><b>Item list</b><div>{activeCategory.items.map(item => <button key={item} onClick={() => { setQuery(item); document.getElementById("pk-products")?.scrollIntoView({ behavior: "smooth" }); }}>{item}</button>)}</div></div>}
            <div className="pk-category-filters"><b>Popular filters</b>{(activeCategory.filters || []).map(item => <span key={item}>{item}</span>)}</div>
          </div>
        )}
      </section>

      {dealPicks.length > 0 && (
        <section className="pk-home-picks" aria-label="Deals and offers">
          <div className="pk-home-picks-heading"><div><span className="pk-kicker">SAVE ON USEFUL FINDS</span><h2>Deals worth a look</h2><p>Products with a listed offer price, while stocks last.</p></div><Link href="/products">See all offers <ArrowUpRight size={15}/></Link></div>
          <div className="pk-picks-grid">{dealPicks.map(p => <article className="pk-pick-card" key={"deal-"+p.id}>
            <Link href={"/product/"+p.id} className="pk-pick-image"><Image src={p.image || "/pinakk-icon.png"} alt={p.name} fill unoptimized sizes="(max-width:700px) 42vw, 18vw"/><span>{Math.round((1-p.price/p.oldPrice!)*100)}% OFF</span></Link>
            <div className="pk-pick-copy"><small>{p.category}</small><Link href={"/product/"+p.id}>{p.name}</Link><div><b>₹{p.price.toLocaleString("en-IN")}</b><del>₹{p.oldPrice!.toLocaleString("en-IN")}</del></div><button disabled={p.stock<1} onClick={()=>add(p)}><Plus size={14}/> Add to bag</button></div>
          </article>)}</div>
        </section>
      )}
      {newArrivals.length > 0 && (
        <section id="pk-new-arrivals" className="pk-home-picks pk-new-arrivals" aria-label="New arrivals">
          <div className="pk-home-picks-heading"><div><span className="pk-kicker">FRESH IN THE CATALOGUE</span><h2>Just arrived</h2><p>Recently published products available to shop.</p></div><Link href="/products">Explore new finds <ArrowUpRight size={15}/></Link></div>
          <div className="pk-picks-grid">{newArrivals.map(p => <article className="pk-pick-card" key={"new-"+p.id}>
            <Link href={"/product/"+p.id} className="pk-pick-image"><Image src={p.image || "/pinakk-icon.png"} alt={p.name} fill unoptimized sizes="(max-width:700px) 42vw, 18vw"/><span className="pk-new-tag">NEW</span></Link>
            <div className="pk-pick-copy"><small>{p.category}</small><Link href={"/product/"+p.id}>{p.name}</Link><div><b>₹{p.price.toLocaleString("en-IN")}</b>{p.oldPrice && p.oldPrice>p.price && <del>₹{p.oldPrice.toLocaleString("en-IN")}</del>}</div><button disabled={p.stock<1} onClick={()=>add(p)}><Plus size={14}/> Add to bag</button></div>
          </article>)}</div>
        </section>
      )}

      <section className="pk-products-section" id="pk-products" aria-labelledby="pk-products-title">
        <div className="pk-section pk-products-inner">
          <div className="pk-section-heading">
            <div><span className="pk-kicker">{catalogueSource === "database" ? "LIVE FROM THE PINAKK CATALOGUE" : "CATALOGUE TEMPORARILY UNAVAILABLE"}</span><h2 id="pk-products-title">{query ? "Your search results" : category === "All" ? "Shop by category." : category + " collection"}</h2><p>{category === "All" && !query ? "Browse collections curated from products added and published by the store." : "Explore accurate product details, prices and current availability."}</p></div>
            <div className="pk-products-heading-actions"><span className="pk-result-count">{filtered.length} items</span><Link href="/products" className="pk-view-all-products">View all products <ArrowUpRight size={15} /></Link></div>
          </div>
          <div className="pk-filter-row">
            {availableCategories.slice(0, 9).map(item => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          {catalogueLoading && <div className="pk-product-grid" aria-label="Loading products">{Array.from({ length: 8 }, (_, i) => <article className="pk-product-skeleton" key={i}><div className="pk-skeleton-image"/><div className="pk-skeleton-line short"/><div className="pk-skeleton-line"/><div className="pk-skeleton-line price"/><div className="pk-skeleton-button"/></article>)}</div>}
          {!catalogueLoading && (category !== "All" || !!query) && <div className="pk-product-grid">
            {filtered.slice(0, 12).map(p => <article className="pk-product-card" key={p.id}>
              <div className="pk-product-image">
                <Link href={"/product/" + p.id} aria-label={"View " + p.name}><Image src={p.image} alt={p.name} fill unoptimized sizes="(max-width: 650px) 45vw, 22vw" style={{objectFit:"contain",padding:10,background:"#fff"}} /></Link>
                {p.badge && <span className="pk-product-badge">{p.badge}</span>}
                <button className={wishlist.includes(p.id) ? "is-saved" : ""} onClick={() => toggleWish(p.id)} aria-label="Save to wishlist"><Heart size={18} /></button>
              </div>
              <div className="pk-product-details">
                <small className="pk-product-category">{p.category}</small>
                {p.tags?.includes("indicative-price") && <small className="pk-stock">Indicative price · confirm before ordering</small>}
                <Link href={"/product/" + p.id} className="pk-product-name">{p.name}</Link>
                {p.description && <p className="pk-product-description">{p.description}</p>}
                <div className="pk-price-row"><b>₹{p.price.toLocaleString("en-IN")}</b>{p.oldPrice && p.oldPrice > p.price && <del>₹{p.oldPrice.toLocaleString("en-IN")}</del>}{p.oldPrice && p.oldPrice > p.price && <em>{Math.round((1 - p.price / p.oldPrice) * 100)}% off</em>}</div>
                <small className={p.stock > 0 ? "pk-stock" : "pk-out-stock"}>{p.stock > 0 ? "In stock · " + p.stock + " available" : "Currently unavailable"}</small>
                <button className="pk-add-button" disabled={p.stock === 0} onClick={() => add(p)}><Plus size={15} /> Add to bag</button>
                <Link href={"/product/" + p.id} className="pk-product-detail-link">View full details <ArrowUpRight size={14} /></Link>
              </div>
            </article>)}
          </div>}
          {!catalogueLoading && filtered.length === 0 && <div className="pk-empty"><Search size={30} /><b>{catalogue.length === 0 ? (catalogueSource === "database" ? "No products have been published yet" : "Product catalogue is unavailable") : "Nothing found just yet"}</b><span>{catalogue.length === 0 ? "The storefront only displays products saved and published in the product database. The store team needs to add products in Admin → Products." : "Try another product name or browse all collections."}</span>{catalogue.length === 0 ? <Link href="/products" className="pk-empty-link">Open all products</Link> : <button onClick={() => { setQuery(""); setCategory("All"); }}>Show all products</button>}</div>}
        </div>
      </section>

      {category === "All" && !query && categoryShowcases.length > 0 && (
        <section className="pk-category-showcases" aria-label="Shop products by category">
          {categoryShowcases.map(item => (
            <div className="pk-category-showcase" key={item.slug}>
              <div className="pk-category-showcase-heading">
                <div>
                  <span className="pk-kicker">SHOP BY CATEGORY</span>
                  <h2>{item.name}</h2>
                  <p>{item.description || "Explore useful picks from this collection."} · {item.productCount} {item.productCount === 1 ? "product" : "products"} · showing {item.products.length}</p>
                </div>
                <button type="button" onClick={() => chooseCategory(item.name)}>View category <ArrowUpRight size={16} /></button>
              </div>
              <div className="pk-category-showcase-grid">
                {item.products.map(p => (
                  <article className="pk-category-product" key={p.id}>
                    <Link href={"/product/" + p.id} className="pk-category-product-image" aria-label={"View " + p.name}>
                      <Image src={p.image || "/pinakk-icon.png"} alt={p.name} fill unoptimized sizes="(max-width: 700px) 42vw, 18vw" />
                    </Link>
                    <div className="pk-category-product-copy">
                      <small>{p.subcategory || item.name}</small>
                      <Link href={"/product/" + p.id}>{p.name}</Link>
                      <div><b>₹{p.price.toLocaleString("en-IN")}</b>{p.oldPrice && p.oldPrice > p.price && <del>₹{p.oldPrice.toLocaleString("en-IN")}</del>}{p.oldPrice && p.oldPrice > p.price && <em>{Math.round((1 - p.price / p.oldPrice) * 100)}% off</em>}</div>
                      <span className={p.stock > 0 ? "available" : "unavailable"}>{p.stock > 0 ? "In stock · " + p.stock + " available" : "Out of stock"}</span>
                      <button className="pk-category-add" disabled={p.stock === 0} onClick={() => add(p)}><Plus size={14}/> Add to bag</button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="pk-seller-banner" aria-label="Sell on PINAKK">
        <div className="pk-seller-banner-mark"><Store size={34} /><span>SELLER<br/>CENTRE</span></div>
        <div className="pk-seller-banner-copy"><span className="pk-kicker">GROW YOUR BUSINESS WITH PINAKK</span><h2>Have products to sell?</h2><p>Join the PINAKK marketplace, showcase your catalogue and manage your business online.</p></div>
        <Link href="https://wa.me/919685535343?text=I%20want%20to%20join%20PINAKK%20as%20a%20seller">Explore seller centre <ArrowUpRight size={17}/></Link>
      </section>

      <section className="pk-story-banner">
        <div className="pk-story-image"><Image src="https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=1200&q=85" alt="Warm everyday home and lifestyle essentials" fill sizes="(max-width: 700px) 100vw, 50vw" /></div>
        <div className="pk-story-copy"><span className="pk-kicker">THE PINAKK WAY</span><h2>More of what matters.<br />Less of what doesn't.</h2><p>School, office, home and outdoor essentials — brought together to make everyday shopping a little simpler.</p><button onClick={() => chooseCategory("All")}>Discover PINAKK <ArrowUpRight size={17} /></button></div>
      </section>

      <footer className="pk-footer" id="pk-support">
        <div className="pk-footer-main">
          <div className="pk-footer-about"><Brand /><p>Your everyday destination for stationery, school books, printing paper, bags, tarpaulin, nets and useful lifestyle essentials. Proudly serving Rehti and nearby communities.</p><a href="tel:9685535343"><Phone size={15} /> +91 96855 35343</a><a href="https://wa.me/919685535343" target="_blank" rel="noreferrer"><Mail size={15} /> Message us on WhatsApp</a></div>
          <div><b>DISCOVER</b><Link href="/products">Shop all products</Link><Link href="/about">About PINAKK</Link><Link href="/blog">PINAKK Journal</Link><button onClick={() => chooseCategory("Stationery")}>Stationery</button><button onClick={() => chooseCategory("Copy & Notebook")}>Copy & Notebook</button><button onClick={() => chooseCategory("School Courses & Books")}>School Courses & Books</button><button onClick={() => chooseCategory("General Items")}>General Items</button></div>
          <div><b>WE'RE HERE TO HELP</b><a href="tel:9685535343">Customer support</a><a href="https://wa.me/919685535343" target="_blank" rel="noreferrer">Order assistance on WhatsApp</a><Link href="/shipping">Shipping information</Link><Link href="/returns">Returns & refunds</Link><Link href="/contact">Contact support</Link></div>
          <div className="pk-footer-note"><b>SHOP WITH CONFIDENCE</b><span><ShieldCheck size={17} /> Secure checkout</span><span><PackageCheck size={17} /> Clear order updates</span><span><Headphones size={17} /> Human support</span><a href="https://wa.me/919685535343" target="_blank" rel="noreferrer"><Phone size={17} /> WhatsApp support</a></div>
        </div>
        <div className="pk-footer-bottom"><span>© {new Date().getFullYear()} PINAKK. All rights reserved.</span><span>Powered by <b>DevaCore</b></span><span>Ashish Stationery & Photocopy · Main Road, Rehti</span></div>
      </footer>

      <nav className="pk-mobile-nav" aria-label="Mobile navigation">
        <Link href="/"><Home /><small>Home</small></Link>
        <button onClick={() => setMobileMenu(!mobileMenu)}><Grid3X3 /><small>Explore</small></button>
        <Link href="/customer"><Heart /><small>Saved</small></Link>
        <Link href="/cart"><ShoppingBag /><small>Bag {count > 0 && <b>{count}</b>}</small></Link>
        <Link href="/customer"><UserRound /><small>Account</small></Link>
      </nav>
      {notice && <div className="pk-toast"><CheckCircle2 size={17} />{notice}<button onClick={() => setNotice("")}>×</button></div>}
    </main>
  );
}
