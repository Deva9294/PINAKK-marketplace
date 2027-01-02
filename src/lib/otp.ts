import { createHash, randomInt } from "node:crypto";

export function generateOtp() {
  return String(randomInt(100000, 1000000));
}
export function hashOtp(code: string, scope: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("AUTH_SECRET must contain at least 32 bytes");
  return createHash("sha256").update(secret + ":" + scope + ":" + code).digest("hex");
}
export async function sendOtpEmail(to: string, code: string, purpose: "login" | "pickup" | "delivery" | "password_reset") {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || process.env.RESEND_FROM;
  if (!key || !from) throw new Error("Configure RESEND_API_KEY and RESEND_FROM_EMAIL in Render");
  const subject = purpose === "login" ? "Your PINAKK login OTP" : purpose === "password_reset" ? "Reset your PINAKK password" : purpose === "pickup" ? "PINAKK store pickup verification OTP" : "PINAKK delivery verification OTP";
  const purposeText = purpose === "login" ? "sign in to your PINAKK account" : purpose === "password_reset" ? "reset your PINAKK account password" : purpose === "pickup" ? "collect your store pickup order" : "receive your home delivery";
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111827"><h2 style="color:#1e40af">PINAKK</h2><p>Use this one-time password to ${purposeText}.</p><div style="font-size:32px;font-weight:800;letter-spacing:8px;padding:18px;background:#f1f5f9;border-radius:12px;text-align:center">${code}</div><p>This code expires in 10 minutes. Never share it with anyone except the PINAKK staff handling your order.</p><small>If you did not request this code, you can ignore this email.</small></div>`;
  const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [to], subject, html }) });
  if (!response.ok) {
    const detail = await response.text();
    console.error("Resend email failed:", response.status, detail.slice(0, 500));
    throw new Error("Could not send OTP email. Check Resend sender verification and domain.");
  }
}
