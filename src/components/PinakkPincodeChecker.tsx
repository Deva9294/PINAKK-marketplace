"use client";

import { FormEvent, useEffect, useState } from "react";
import { MapPin, CheckCircle2, AlertCircle } from "lucide-react";

type Result = { zoneName?: string; deliveryFee?: number; freeDelivery?: boolean };

export default function PinakkPincodeChecker() {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("pinakk-pincode") || "";
    if (saved) {
      setPin(saved);
      check(saved, false);
    }
  }, []);

  async function check(value: string, showErrors = true) {
    if (!/^\d{6}$/.test(value)) {
      if (showErrors) setError("Enter a valid 6-digit PIN code.");
      setResult(null);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/shipping/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ postalCode: value, subtotal: 0 }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Delivery availability could not be checked.");
      setResult(data);
      localStorage.setItem("pinakk-pincode", value);
    } catch (cause) {
      setResult(null);
      if (showErrors) setError(cause instanceof Error ? cause.message : "Delivery check failed.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void check(pin);
  }

  return (
    <div className="pk-pincode">
      <form onSubmit={submit} aria-label="Check delivery PIN code">
        <MapPin size={16} aria-hidden="true" />
        <label htmlFor="pk-delivery-pin"><span>Deliver to</span><input id="pk-delivery-pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pin} onChange={event => { setPin(event.target.value.replace(/\D/g, "").slice(0, 6)); setResult(null); setError(""); }} placeholder="PIN code" /></label>
        <button type="submit" disabled={busy || pin.length !== 6}>{busy ? "…" : "Check"}</button>
      </form>
      {result && <small className="pk-pin-success"><CheckCircle2 size={12} /> {result.zoneName || "Delivery available"} · {result.freeDelivery ? "Free delivery" : "Delivery from ₹" + Number(result.deliveryFee || 0).toLocaleString("en-IN")}</small>}
      {error && <small className="pk-pin-error"><AlertCircle size={12} /> {error}</small>}
    </div>
  );
}
