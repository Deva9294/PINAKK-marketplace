"use client";

import { useState } from "react";
import { ShoppingBag, Check } from "lucide-react";

type VariantOption = { id: string; sku?: string; attributes: Record<string,string>; price?: number; stock: number; image?: string };
type Props = { productId: string; productName: string; maxQuantity: number; basePrice?: number; variants?: VariantOption[]; disabled?: boolean; disabledLabel?: string };

export default function ProductAddButton({ productId, productName, maxQuantity, basePrice = 0, variants = [], disabled = false, disabledLabel = "Out of stock" }: Props) {
  const [added, setAdded] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const selectedVariant = variants.find(variant => variant.id === selectedVariantId);
  const hasVariants = variants.length > 0;
  const availableStock = hasVariants ? (selectedVariant?.stock ?? 0) : maxQuantity;
  function addToBag() {
    try {
      if (hasVariants && !selectedVariant) return;
      const current = JSON.parse(localStorage.getItem("pinakk-cart") || "[]") as { id: string; variantId?: string; qty: number }[];
      const limit = Math.max(0, Math.min(20, Math.floor(availableStock || 0)));
      const found = current.find(item => item.id === productId && (item.variantId || "") === (selectedVariantId || ""));
      if (limit < 1 || (found && found.qty >= limit)) { setAdded(false); return; }
      const next = found
        ? current.map(item => item.id === productId && (item.variantId || "") === (selectedVariantId || "") ? { ...item, qty: Math.min(limit, item.qty + 1) } : item)
        : [...current, { id: productId, ...(selectedVariantId ? { variantId: selectedVariantId } : {}), qty: 1 }];
      localStorage.setItem("pinakk-cart", JSON.stringify(next));
      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
    } catch { setAdded(false); }
  }
  return (
    <div className="pk-add-to-bag-wrap">
      {hasVariants && <label className="pk-variant-select-label">Choose option
        <select value={selectedVariantId} onChange={event => { setSelectedVariantId(event.target.value); setAdded(false); }}>
          <option value="">Select size / option</option>
          {variants.map((variant,index) => <option key={variant.id} value={variant.id} disabled={variant.stock < 1}>
            {Object.entries(variant.attributes).map(([key,value]) => key.replace(/([A-Z])/g," $1") + ": " + value).join(" · ") || "Option " + (index + 1)} — {variant.stock > 0 ? "₹" + (variant.price ?? basePrice).toLocaleString("en-IN") + " · " + variant.stock + " left" : "Out of stock"}
          </option>)}
        </select>
      </label>}
      <button className="pk-detail-add" onClick={addToBag} disabled={disabled || availableStock < 1 || (hasVariants && !selectedVariant)} aria-label={"Add " + productName + " to shopping bag"}>
        {added ? <Check size={18} /> : <ShoppingBag size={18} />}
        {disabled ? disabledLabel : added ? "Added to your bag" : hasVariants && !selectedVariant ? "Choose an option" : "Add to bag"}
      </button>
    </div>
  );
}
