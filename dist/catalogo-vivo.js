"use strict";

window.DTBCatalogoVivo = (()=>{
  const endpoint="https://backend.leadconnectorhq.com/products/public?locationId=10FfRFwQOe9wtn0DY8XL";
  const pageSize=100;
  const months=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const categories=[[/senderismo|trekking/,"Senderismo"],[/pueblos? magicos?/,"Pueblos mágicos"],[/balneario/,"Balnearios"],[/playa/,"Playas"],[/hospedaje tematico/,"Hospedaje temático"],[/aventur/,"Aventura"]];
  const parser=new DOMParser();
  const fields=["INICIO","COL","ABORDAJE","MAPA"];

  function publicText(value) {
    const markup=String(value||"").replace(/<br\s*\/?>(?=.)|<\/(?:p|li|div|h[1-6])>/gi,"$&\n");
    const document=parser.parseFromString(markup,"text/html");
    document.querySelectorAll("script,style,template,noscript").forEach(node=>node.remove());
    return document.body.textContent.normalize("NFKC");
  }
  const tag=(text,key)=>text.match(new RegExp("\\["+key+"\\]([\\s\\S]*?)\\[/"+key+"\\]","i"))?.[1].trim()||"";
  const strip=(text,key)=>text.replace(new RegExp("\\["+key+"\\][\\s\\S]*?\\[/"+key+"\\]","gi"),"");
  const cleanLine=text=>text.replace(/\s+/g," ").trim();
  function httpsPicture(value) {
    if (typeof value!=="string"||!/^https:\/\//i.test(value)) return "";
    try {
      const url=new URL(value);
      return url.protocol==="https:"&&!url.username&&!url.password ? url.href : "";
    } catch {
      return "";
    }
  }

  function dateFrom(text,D) {
    if (D.dateValid(text)) return text;
    const clean=D.standard(text);
    const day=clean.match(/\b(\d{1,2})\b/)?.[1], year=clean.match(/\b(\d{4})\b/)?.[1];
    const month=months.findIndex(name=>clean.includes(name));
    if (!day||!year||month<0) return "";
    const iso=`${year}-${String(month+1).padStart(2,"0")}-${day.padStart(2,"0")}`;
    return D.dateValid(iso)?iso:"";
  }
  function normalize(product,previous) {
    const D=window.DTB, A=window.DTB_ATLAS;
    const id=String(product._id||""), title=cleanLine(String(product.name||""));
    const amount=Number(product.amount), price=product.amount==null||!Number.isFinite(amount)?previous?.price:amount;
    if (!/^[0-9a-f]{24}$/i.test(id)||!title||!Number.isFinite(price)||price<0||product.isAvailable===false||(product.currency&&product.currency!=="MXN")) return null;
    const text=publicText(product.description);
    const [zone,dateLabel]=tag(text,"INICIO").split("|").map(cleanLine);
    const date=dateFrom(dateLabel||"",D);
    if (!date) return null;
    const cols=tag(text,"COL").split("|").map(cleanLine).filter(Boolean);
    const [state,destination]=tag(text,"MAPA").split("|").map(cleanLine);
    const explicitDays=cols.join(" ").match(/\b([1-9]\d?)\s*d[ií]as?/i)?.[1];
    const foundCategory=categories.find(([pattern])=>pattern.test(D.standard(cols.join(" "))));
    const originalPhoto=httpsPicture(product.image)||httpsPicture(product.medias?.[0]?.url);
    const oldGallery=previous?.gallery||[];
    const media=Array.isArray(product.medias)?product.medias:[];
    const photos=media.map(item=>httpsPicture(item?.url)).filter(url=>url&&url!==originalPhoto);
    const gallery=photos.length ? [...new Set(photos)].slice(0,10) : oldGallery;
    let narrative=fields.reduce(strip,text);
    const sections=[];
    narrative=narrative.replace(/\[(P|FAQ)\]([\s\S]*?)\[\/\1\]/gi,(_,type,part)=>{
      const divider=part.indexOf("|");
      const kind=type.toUpperCase();
      const titled=kind==="P"&&divider>0;
      const label=titled?cleanLine(part.slice(0,divider)):kind==="FAQ"?"Información publicada":"Información del viaje";
      const lines=(titled?part.slice(divider+1):part).split(/\n|\|/).map(cleanLine).filter(Boolean);
      if (lines.length) sections.push([label,lines]);
      return "";
    });
    const description=narrative.split(/\n/).map(cleanLine).filter(Boolean).slice(0,45);
    return {id,title,date,price,zone:A.normalizeZone(zone||previous?.zone),days:Number(explicitDays)||previous?.days||(/full break|weekend break/.test(D.standard(cols.join(" ")))?2:1),
      category:foundCategory?.[1]||previous?.category||"Aventura",categoryVerified:Boolean(foundCategory)||previous?.categoryVerified||false,
      origins:A.normalizeOrigins(tag(text,"ABORDAJE").split("|")),image:originalPhoto||previous?.image||"assets/foto-0a691bae190a.webp",
      fallbackImage:previous?.image||"assets/foto-0a691bae190a.webp",gallery,
      description:description.length?description:previous?.description||[],
      sections:sections.length?sections:previous?.sections||[],
      ...(state ? {map:{state:A.normalizeZone(state),destination:destination||""}} : {})};
  }
  async function page(offset,signal) {
    const response=await fetch(`${endpoint}&limit=${pageSize}&offset=${offset}`,{signal,credentials:"omit"});
    if (!response.ok) throw Error("Catálogo temporalmente indisponible");
    const data=await response.json();
    if (!Array.isArray(data.products)||!Number.isFinite(Number(data.total))) throw Error("Respuesta incompleta");
    return data;
  }
  async function refresh(snapshot) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try {
      const first=await page(0,controller.signal);
      const total=Number(first.total);
      if (!Number.isInteger(total)||total<0||total>2500) throw Error("Totales del catálogo fuera de rango");
      const rest=[];
      for (let offset=pageSize;offset<total;offset+=pageSize*3) {
        const batch=[offset,offset+pageSize,offset+pageSize*2].filter(value=>value<total);
        rest.push(...await Promise.all(batch.map(value=>page(value,controller.signal))));
      }
      const products=[first,...rest].flatMap(item=>item.products);
      const byId=new Map(products.map(item=>[item._id,item]));
      if (byId.size!==total) throw Error("El catálogo cambió durante la lectura");
      const previous=new Map(snapshot.map(trip=>[trip.id,trip]));
      const next=[...byId.values()].map(item=>normalize(item,previous.get(item._id))).filter(Boolean);
      if (total>0&&!next.length) throw Error("Las fechas publicadas no se pudieron interpretar");
      return window.DTB.filterTrips(next,{period:"upcoming"});
    } finally { clearTimeout(timeout); }
  }
  return {refresh};
})();
