import React, { useEffect } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MapContainer, TileLayer, CircleMarker, Circle, Popup, Polyline, Marker, useMap } from 'react-leaflet';
import { divIcon } from 'leaflet';
import { Ambulance, Car, Construction, Flame, Hospital, House, LifeBuoy, MapPin, Mountain, Shield, Siren, Thermometer, Tornado, TriangleAlert, Truck, Waves, CloudRain, Activity } from 'lucide-react';

type Props = { incidents:any[]; shelters:any[]; hospitals:any[]; routes?:any[]; showIncidents?:boolean; compact?:boolean; showHazards?:boolean; center?:[number,number] };

function Recenter({center}:{center:[number,number]}){ const map=useMap(); useEffect(()=>{ map.flyTo(center, center[0]===21.2514 && center[1]===81.6296 ? 11 : 10, {duration:0.8}); },[center,map]); return null; }

// Route / asset styling — vector icons replace the previous emoji markers.
const routeMeta:any = {
  EVACUATION:{Icon:Car, label:'Civilian evacuation', color:'#ffd60a'},
  AMBULANCE:{Icon:Ambulance, label:'Ambulance', color:'#64d2ff'},
  RESCUE:{Icon:LifeBuoy, label:'NDRF / Rescue', color:'#30d158'},
  POLICE:{Icon:Shield, label:'Police', color:'#0a84ff'},
  FIRE:{Icon:Siren, label:'Fire brigade', color:'#ff453a'},
  JCB:{Icon:Truck, label:'Heavy equipment', color:'#ff9f0a'},
  CRANE:{Icon:Construction, label:'Crane / Heavy rescue', color:'#bf5af2'},
};
const pin=(Icon:any,color:string,size:number,cls:string)=>divIcon({className:`px-pin ${cls}`,html:`<span style="--pin:${color}">${renderToStaticMarkup(<Icon size={Math.round(size*0.5)} strokeWidth={2.2} />)}</span>`,iconSize:[size,size],iconAnchor:[size/2,size/2]});
const emojiIcon=(Icon:any,color:string)=>pin(Icon,color,28,'px-route');
const hazardIcon=(Icon:any,color:string)=>pin(Icon,color,38,'px-hazard');
function hazardGlyph(type:string){ const t=String(type).toUpperCase(); if(t.includes('FLOOD')) return Waves; if(t.includes('FIRE')||t.includes('WILDFIRE')) return Flame; if(t.includes('CYCLONE')) return Tornado; if(t.includes('EARTH')) return Activity; if(t.includes('LANDSLIDE')) return Mountain; if(t.includes('RAIN')) return CloudRain; if(t.includes('HEAT')) return Thermometer; return TriangleAlert; }
const sevColor=(risk:string)=>risk==='CRITICAL'?'#ff453a':risk==='HIGH'?'#ff9f0a':'#ffd60a';

export default function MapView({incidents,shelters,hospitals,routes=[],showIncidents=true,compact=false,showHazards=true,center=[21.2514,81.6296]}:Props){
  return <div className={`map-wrap ${compact?'compact':''}`}>
    <MapContainer center={center} zoom={11} scrollWheelZoom className="map"><Recenter center={center} />
      <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" className="px-tiles" />
      {(shelters || []).map((s:any)=><CircleMarker key={s.id} center={[s.lat,s.lon]} radius={8} pathOptions={{color:'#30d158',fillColor:'#30d158',fillOpacity:.9,weight:2}}><Popup><b>{s.name}</b><br/>Available: {s.capacity-s.occupancy}</Popup></CircleMarker>)}
      {(hospitals || []).map((h:any)=><CircleMarker key={h.id} center={[h.lat,h.lon]} radius={8} pathOptions={{color:'#0a84ff',fillColor:'#0a84ff',fillOpacity:.9,weight:2}}><Popup><b>{h.name}</b><br/>{h.open?'OPEN':'CLOSED'}</Popup></CircleMarker>)}
      {showHazards && showIncidents && (incidents || []).map((i:any)=>{ const risk=String(i.severity).toUpperCase(); const radius=risk==='CRITICAL'?Math.min(9000,Math.max(1800,Math.sqrt(Math.max(1,Number(i.affected_population||0)))*18)):risk==='HIGH'?Math.min(7000,Math.max(1400,Math.sqrt(Math.max(1,Number(i.affected_population||0)))*15)):Math.min(5000,Math.max(1000,Math.sqrt(Math.max(1,Number(i.affected_population||0)))*12)); const stroke=sevColor(risk); const HIcon=hazardGlyph(i.disaster_type); return <React.Fragment key={`hazard-group-${i.incident_id}`}><Circle key={`hazard-${i.incident_id}`} center={[i.latitude,i.longitude]} radius={radius} pathOptions={{color:stroke,fillColor:stroke,fillOpacity:.10,weight:1.5,dashArray:'6 6'}}><Popup><b>{risk} hazard zone</b><br/>{i.disaster_type} · {i.district}<br/>Estimated exposure: {Number(i.affected_population||0).toLocaleString()} people</Popup></Circle><Marker position={[i.latitude,i.longitude]} icon={hazardIcon(HIcon,stroke)}><Popup><b>Hazard point</b><br/>{i.disaster_type} · {i.district}<br/>{risk} · {Number(i.affected_population||0).toLocaleString()} affected</Popup></Marker></React.Fragment> })}
      {(routes || []).map((r:any)=>{ const meta=routeMeta[r.route_type]||routeMeta.EVACUATION; const path=r.path?.length?r.path:[[r.origin_lat,r.origin_lon],[r.destination_lat,r.destination_lon]]; const mid=path[Math.floor(path.length/2)]||path[0]; const OriginIcon=r.route_type==='EVACUATION'?MapPin:meta.Icon; const DestIcon=r.route_type==='EVACUATION'?House:r.route_type==='AMBULANCE'?Hospital:MapPin; const sourceLabel=r.route_type==='EVACUATION'?'Affected area':'Response base'; const destinationLabel=r.route_type==='EVACUATION'?'Relief shelter':meta.label+' destination'; return <React.Fragment key={r.route_id}><Polyline positions={path} pathOptions={{color:meta.color,weight:4,opacity:.92,lineCap:'round',lineJoin:'round',dashArray:r.status==='PLANNED'?'9 7':undefined}}><Popup className="route-popup"><div className="map-popup-detail"><b>{meta.label} route</b><span>Distance: {r.distance_km} km</span><span>Estimated time: {r.eta_minutes} min</span><span>Status: {r.status}</span><span>Source: {r.official?'Official':'Simulation'}</span></div></Popup></Polyline><Marker position={mid as [number,number]} icon={emojiIcon(meta.Icon,meta.color)}><Popup className="route-popup"><div className="map-popup-detail"><b>{meta.label}</b><span>This marker represents the active {meta.label.toLowerCase()} movement corridor.</span><span>Distance: {r.distance_km} km · ETA: {r.eta_minutes} min</span><span>Status: {r.status} · {r.official?'Official route':'Simulation route'}</span></div></Popup></Marker><Marker position={[r.origin_lat,r.origin_lon]} icon={emojiIcon(OriginIcon,meta.color)}><Popup className="route-popup"><div className="map-popup-detail"><b>{sourceLabel}</b><span>{r.route_type==='EVACUATION'?'People are being guided from the affected area toward the designated relief shelter.':'Response assets are being coordinated from this point toward the incident.'}</span><span>Route: {meta.label}</span><span>Status: {r.status}</span></div></Popup></Marker><Marker position={[r.destination_lat,r.destination_lon]} icon={emojiIcon(DestIcon,meta.color)}><Popup className="route-popup"><div className="map-popup-detail"><b>{destinationLabel}</b><span>{r.route_type==='EVACUATION'?'Designated destination for the evacuation movement.':'Destination point for the response operation.'}</span><span>Distance: {r.distance_km} km · ETA: {r.eta_minutes} min</span><span>{r.official?'Official route':'Simulation route'}</span></div></Popup></Marker></React.Fragment>})}
    </MapContainer>
    <div className="map-legend"><span><i className="dot shelter"/> Shelter</span><span><i className="dot hospital"/> Hospital</span>{showIncidents&&<span><i className="dot incident"/> Hazard point</span>}{showHazards&&showIncidents&&<span><i className="dot hazard"/> Hazard zone</span>}{(routes || []).length>0&&<span><i className="dot route"/> Routes</span>}</div>
  </div>
}
