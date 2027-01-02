"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, PackageCheck, RefreshCw, Truck } from "lucide-react";
import LiveCourierMap from "@/components/LiveCourierMap";

type TrackingData = {
  order: { orderNumber: string; status: string; fulfillmentMethod: string; items?: Array<{name:string;quantity:number;sellerFulfillmentStatus?:string}>; address?: { lat?: number; lng?: number; line1?: string; city?: string } };
  shipment?: null | { method:string; status:string; carrier?:string; trackingNumber?:string; trackingUrl?:string; estimatedDeliveryAt?:string|null; shippedAt?:string|null; deliveredAt?:string|null; trackingEvents?:Array<{status:string;description?:string;location?:string;occurredAt:string}> };
  location: null | { lat: number; lng: number; accuracy?: number; updatedAt: string };
  message: string;
};
const steps = ["pending", "confirmed", "processing", "ready", "shipped", "delivered"];

export default function TrackOrderPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<TrackingData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [needsPhone, setNeedsPhone] = useState(false);
  const [phone, setPhone] = useState("");
  const [guestMode, setGuestMode] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = guestMode
        ? await fetch("/api/public/orders/track", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ orderId: params.id, phone })
          })
        : await fetch("/api/account/orders/" + params.id + "/tracking", { cache: "no-store" });
      const result = await response.json();
      if (response.status === 401 && !guestMode) {
        setNeedsPhone(true);
        setError("");
        return;
      }
      if (!response.ok) throw new Error(result.error || "Tracking unavailable");
      setData(result);
      setNeedsPhone(false);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tracking unavailable");
    } finally {
      setLoading(false);
    }
  }, [params.id, guestMode, phone]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 8000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function verifyGuestPhone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/public/orders/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderId: params.id, phone })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Order could not be found");
      setData(result);
      setGuestMode(true);
      setNeedsPhone(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Order could not be found");
    } finally {
      setLoading(false);
    }
  }

  return <main className="pinakk-account">
    <header className="pinakk-account-header">
      <Link href="/customer" className="pa-brand"><b>ℙ</b><span>PINAKK<small>ORDER TRACKING</small></span></Link>
      <Link href="/customer"><ArrowLeft size={16}/> My account</Link>
    </header>
    <section className="pinakk-account-body">
      <div className="pinakk-account-welcome">
        <div><small>DELIVERY UPDATES</small><h1>Track your order</h1><p>Live tracking refreshes automatically every 8 seconds.</p></div>
        <button onClick={load}><RefreshCw size={15}/> Refresh</button>
      </div>
      {loading && <p>Loading order tracking…</p>}
      {needsPhone && !data && <section className="pinakk-account-card">
        <h2>Verify your order</h2>
        <p>Enter the mobile number used at checkout to securely view this order's status and courier location.</p>
        <form onSubmit={verifyGuestPhone}>
          <label>Registered mobile number
            <input required type="tel" inputMode="tel" autoComplete="tel" pattern="(?:\+91[- ]?)?[6-9][0-9]{9}" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="10-digit mobile number"/>
          </label>
          <button className="pa-primary-link" disabled={loading}>Verify & track order</button>
        </form>
      </section>}
      {error && <p className="pa-error">{error}</p>}
      {data && <>
        <section className="pinakk-track-card">
          <div><small>ORDER NUMBER</small><h2>{data.order.orderNumber}</h2><span className={"pa-status " + data.order.status}>{data.order.status}</span></div>
          <p>{data.message}</p>
          <div className="pinakk-track-steps">{steps.map((step, i) => <div key={step} className={steps.indexOf(data.order.status) >= i ? "done" : ""}><i/><span>{step}</span></div>)}</div>
          {data.shipment ? <section style={{marginTop:18,padding:14,border:"1px solid #e5eaf2",borderRadius:12,background:"#fff"}}>
            <h3 style={{margin:"0 0 10px",fontSize:16}}>Shipment details</h3>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(135px,1fr))",gap:10,fontSize:13}}>
              <div><small>METHOD</small><p style={{margin:"4px 0",fontWeight:600}}>{data.shipment.method.replaceAll("-"," ").toUpperCase()}</p></div>
              <div><small>SHIPMENT STATUS</small><p style={{margin:"4px 0",fontWeight:600}}>{data.shipment.status.replaceAll("_"," ").toUpperCase()}</p></div>
              {data.shipment.carrier ? <div><small>CARRIER</small><p style={{margin:"4px 0",fontWeight:600}}>{data.shipment.carrier}</p></div> : null}
              {data.shipment.trackingNumber ? <div><small>TRACKING NUMBER</small><p style={{margin:"4px 0",fontWeight:600}}>{data.shipment.trackingNumber}</p></div> : null}\n              {data.shipment.trackingUrl?.startsWith("https://") ? <div><small>COURIER TRACKING</small><p style={{margin:"4px 0"}}><a href={data.shipment.trackingUrl} target="_blank" rel="noopener noreferrer" style={{fontWeight:700,color:"#1e40af",textDecoration:"underline"}}>Track on carrier website ↗</a></p></div> : null}
              {data.shipment.estimatedDeliveryAt ? <div><small>ESTIMATED DELIVERY</small><p style={{margin:"4px 0",fontWeight:600}}>{new Date(data.shipment.estimatedDeliveryAt).toLocaleString("en-IN")}</p></div> : null}
            </div>
            {data.shipment.trackingEvents?.length ? <div style={{marginTop:12,borderTop:"1px solid #edf1f6",paddingTop:10}}><h4 style={{margin:"0 0 8px",fontSize:14}}>Shipment activity</h4>{[...data.shipment.trackingEvents].reverse().map((event,index)=><div key={index} style={{display:"flex",gap:10,padding:"8px 0",fontSize:13}}><i style={{width:8,height:8,marginTop:5,borderRadius:8,background:"#1e40af",flexShrink:0}}/><div><b>{event.status.replaceAll("_"," ").toUpperCase()}</b>{event.description ? <p style={{margin:"3px 0",color:"#475569"}}>{event.description}</p> : null}<small>{event.location ? event.location+" · " : ""}{new Date(event.occurredAt).toLocaleString("en-IN")}</small></div></div>)}</div> : <p style={{fontSize:13,color:"#64748b",marginBottom:0}}>Detailed shipment events will appear here as the order progresses.</p>}
          </section> : null}
          {data.order.items?.length ? <section style={{marginTop:18,padding:14,border:"1px solid #e5eaf2",borderRadius:12,background:"#fff"}}><h3 style={{margin:"0 0 10px",fontSize:16}}>Product preparation</h3>{data.order.items.map((item,index)=><div key={index} style={{display:"flex",justifyContent:"space-between",gap:10,padding:"9px 0",borderTop:index?"1px solid #edf1f6":"none",fontSize:13}}><span>{item.name} × {item.quantity}</span><b style={{color:item.sellerFulfillmentStatus==="ready"?"#15803d":"#1e40af"}}>{(item.sellerFulfillmentStatus||"pending").replaceAll("_"," ").toUpperCase()}</b></div>)}</section> : null}
        </section>
        {data.location ? <LiveCourierMap lat={data.location.lat} lng={data.location.lng} updatedAt={data.location.updatedAt} accuracy={data.location.accuracy} destination={Number.isFinite(data.order.address?.lat)&&Number.isFinite(data.order.address?.lng)?{lat:data.order.address!.lat!,lng:data.order.address!.lng!}:null} destinationLabel={[data.order.address?.line1,data.order.address?.city].filter(Boolean).join(", ")||"Customer delivery address"}/> : <section className="pinakk-track-card"><Truck size={28}/><p>{data.message}</p></section>}
      </>}
    </section>
  </main>;
}
