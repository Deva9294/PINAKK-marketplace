"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker, Polyline } from "leaflet";

type Point={lat:number;lng:number};
type Props={lat:number;lng:number;updatedAt?:string;accuracy?:number;destination?:Point|null;destinationLabel?:string};
function distanceMeters(a:Point,b:Point){const rad=Math.PI/180,dLat=(b.lat-a.lat)*rad,dLng=(b.lng-a.lng)*rad;const h=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2;return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));}
export default function LiveCourierMap({lat,lng,updatedAt,accuracy,destination,destinationLabel="Delivery address"}:Props){
 const host=useRef<HTMLDivElement|null>(null),mapRef=useRef<LeafletMap|null>(null),courierRef=useRef<Marker|null>(null),destinationRef=useRef<Marker|null>(null),routeRef=useRef<Polyline|null>(null),animationRef=useRef<number|null>(null),routeKey=useRef(""),routeOrigin=useRef<Point|null>(null),routeFetchedAt=useRef(0);
 const [routeState,setRouteState]=useState<"loading"|"ready"|"fallback"|"none">("none");const [routeMetrics,setRouteMetrics]=useState<{distance:number;duration:number}|null>(null);
 useEffect(()=>{
  let disposed=false;
  (async()=>{
   const L=await import("leaflet");if(disposed||!host.current)return;
   if(!mapRef.current){
    const map=L.map(host.current,{zoomControl:true,scrollWheelZoom:false}).setView([lat,lng],15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
    const courierIcon=L.divIcon({className:"pk-courier-marker",html:'<span class="pk-courier-pulse"></span><span class="pk-courier-core">➤</span>',iconSize:[38,38],iconAnchor:[19,19]});
    courierRef.current=L.marker([lat,lng],{icon:courierIcon,zIndexOffset:1000}).addTo(map).bindPopup("PINAKK delivery partner");
    mapRef.current=map;
   }
   const map=mapRef.current;
   const previous=courierRef.current?.getLatLng();
   if(previous&&courierRef.current){
    if(animationRef.current!==null)cancelAnimationFrame(animationRef.current);
    const start=performance.now(),from={lat:previous.lat,lng:previous.lng},to={lat,lng},duration=1100;
    const step=(now:number)=>{const t=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-t,3);courierRef.current?.setLatLng([from.lat+(to.lat-from.lat)*ease,from.lng+(to.lng-from.lng)*ease]);if(t<1)animationRef.current=requestAnimationFrame(step)};
    animationRef.current=requestAnimationFrame(step);
   }
   if(destination&&Number.isFinite(destination.lat)&&Number.isFinite(destination.lng)){
    if(!destinationRef.current){const icon=L.divIcon({className:"pk-destination-marker",html:'<span>⌖</span>',iconSize:[34,42],iconAnchor:[17,38]});destinationRef.current=L.marker([destination.lat,destination.lng],{icon}).addTo(map).bindPopup(destinationLabel)}
    else destinationRef.current.setLatLng([destination.lat,destination.lng]);
    const key=[destination.lat.toFixed(5),destination.lng.toFixed(5)].join(",");
    const movedMeters=routeOrigin.current?distanceMeters(routeOrigin.current,{lat,lng}):Infinity;
    const shouldRefreshRoute=routeKey.current!==key||movedMeters>=120||Date.now()-routeFetchedAt.current>=45000;
    if(shouldRefreshRoute){
     routeKey.current=key;routeOrigin.current={lat,lng};routeFetchedAt.current=Date.now();setRouteState("loading");
     try{
      const url=`https://router.project-osrm.org/route/v1/driving/${lng},${lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
      const response=await fetch(url);const data=await response.json();
      if(!response.ok||data.code!=="Ok"||!data.routes?.[0]?.geometry?.coordinates)throw new Error("Route unavailable");
      if(disposed)return;
      const points=data.routes[0].geometry.coordinates.map((p:number[])=>[p[1],p[0]] as [number,number]);setRouteMetrics({distance:Number(data.routes[0].distance)||0,duration:Number(data.routes[0].duration)||0});
      if(routeRef.current)routeRef.current.setLatLngs(points);else routeRef.current=L.polyline(points,{color:"#1e40af",weight:5,opacity:.82,lineCap:"round",lineJoin:"round"}).addTo(map);
      map.fitBounds(L.latLngBounds(points),{padding:[38,38],maxZoom:16});setRouteState("ready");
     }catch{
      if(disposed)return;
      if(routeRef.current)routeRef.current.setLatLngs([[lat,lng],[destination.lat,destination.lng]]);
      else routeRef.current=L.polyline([[lat,lng],[destination.lat,destination.lng]],{color:"#1e40af",weight:4,dashArray:"8 9",opacity:.7}).addTo(map);
      map.fitBounds(L.latLngBounds([[lat,lng],[destination.lat,destination.lng]]),{padding:[38,38],maxZoom:15});setRouteState("fallback");
     }
    }else{
     courierRef.current?.setLatLng([lat,lng]);
    }
   }else{setRouteState("none");setRouteMetrics(null);map.setView([lat,lng],Math.max(map.getZoom(),15))}
  })();
  return()=>{disposed=true};
 },[lat,lng,destination?.lat,destination?.lng,destinationLabel]);
 useEffect(()=>()=>{if(animationRef.current!==null)cancelAnimationFrame(animationRef.current);mapRef.current?.remove();mapRef.current=null;courierRef.current=null;destinationRef.current=null;routeRef.current=null},[]);
 return <div className="pinakk-live-map-wrap"><div ref={host} className="pinakk-live-map" aria-label="Live PINAKK courier route map"/><div className="pinakk-map-caption"><span><i/> Courier's live position {destination?"· Destination marked":""}</span><small>{updatedAt?"Updated "+new Date(updatedAt).toLocaleTimeString("en-IN"):"Waiting for location"}{accuracy?" · GPS ±"+Math.round(accuracy)+" m":""}{destination?(routeState==="loading"?" · Calculating route":routeState==="ready"&&routeMetrics?" · "+(routeMetrics.distance/1000).toFixed(1)+" km · "+(routeMetrics.duration<3600?Math.max(1,Math.round(routeMetrics.duration/60))+" min":Math.floor(routeMetrics.duration/3600)+" hr "+Math.round(routeMetrics.duration%3600/60)+" min")+" ETA":routeState==="fallback"?" · Direct route preview":""):""}</small></div></div>;
}
