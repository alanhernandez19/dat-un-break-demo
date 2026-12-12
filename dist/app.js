"use strict";

const D = window.DTB;
const Atlas = window.DTB_ATLAS;
const trips = window.DTB_CATALOGO;
const snapshotTrips=trips.map(trip=>({...trip,zone:Atlas.normalizeZone(trip.zone),origins:Atlas.normalizeOrigins(trip.origins||[])}));
trips.splice(0,trips.length,...D.filterTrips(snapshotTrips,{period:"upcoming"}));
const byId = new Map(trips.map(t => [t.id,t]));
const main = document.querySelector("main");
const chat = document.querySelector("#chat");
const messages = document.querySelector("#chat-mensajes");
const chatActions = document.querySelector("#chat-acciones");
const startup = window.DTBInicio;
const nativeDialog = typeof chat.showModal === "function";
let categoryOptions = D.categories.filter(name => trips.some(t => t.category === name)).map(name => [name,name]);
const snapshot = "2026-12-08";
const groupPhoto = "assets/foto-0a691bae190a.webp";
const agencyAssets="assets/agencia/";
const crew=[
  ["Angelica Álvarez","angelica-alvarez.webp"],
  ["Carlos Corona","carlos-corona.webp"],
  ["Oscar Benítez","oscar-benitez.webp"],
  ["Ángeles Hernández","angeles-hernandez.webp"],
  ["Sonia Regalado","sonia-regalado.webp"],
  ["Alberto González","alberto-gonzalez.webp"],
  ["Laura Enciso","laura-enciso.jpg"],
  ["Karla Pinzon","karla-pinzon.webp"],
  ["Marco Antonio Sánchez","marco-antonio-sanchez.webp"],
  ["Jessi Ovalle","jessi-ovalle.webp"],
  ["Ana Karen","ana-karen.webp"],
  ["Víctor Liceaga","victor-liceaga.webp"],
  ["Berenice Cruz","berenice-cruz.webp"],
  ["Oscar García","oscar-garcia.webp"],
  ["Ruben Gutiérrez","ruben-gutierrez.webp"]
];
const breaks=[
  ["Mini Break","Escapadas de un día",{days:"1"},"assets/foto-b2798136956a.webp"],
  ["Weekend Break","Este fin de semana",{period:"weekend"},"assets/foto-3768171bfa72.webp"],
  ["Full Break","Viajes de varios días",{days:"2+"},"assets/foto-e7cf99a918a4.webp"],
  ["Hiking Break","Rutas de senderismo",{category:"Senderismo"},"assets/foto-119a80e947dd.webp"]
];
const social = {
  instagram:"https://www.instagram.com/dat_un_break_/?hl=es",facebook:"https://www.facebook.com/dat.un.break1/",
  tiktok:"https://www.tiktok.com/@datunbreak"
};
const questions = [
  ["¿Cómo aparto un viaje?","Las preguntas frecuentes de DaT Un Break indican un anticipo habitual del 50%. El equipo puede confirmar el monto y la fecha límite para tu salida."],
  ["¿Qué incluye el precio?","Depende del tour. En cada ficha puedes revisar el transporte, las actividades y los costos extra publicados para esa salida."],
  ["¿Desde dónde salen?","Hay salidas desde CDMX y Estado de México. Algunas incluyen más zonas. Consulta los puntos y horarios en la ficha del viaje."],
  ["¿Puedo viajar con niños o mascotas?","Depende de la actividad. Consulta con el equipo antes de reservar, con el nombre de la salida y la edad de quienes viajan."],
  ["¿Qué pasa después del pago?","En la operación de DaT Un Break, la agencia pide enviar el comprobante por WhatsApp y confirma la reserva. Confirma disponibilidad y condiciones con la agencia antes de transferir."],
  ["¿Cuándo se liquida el viaje?","La agencia publica como referencia cinco días antes de los tours de un día y quince días antes de los viajes más largos. Confirma la condición de tu salida."],
  ["¿Se puede cancelar?","Las preguntas frecuentes de la agencia indican que no realiza reembolsos por cancelación. Consulta las condiciones aplicables antes de apartar."],
  ["¿Qué transporte utilizan?","Según el destino, la agencia usa autobús o camioneta turística. Consulta el transporte previsto en la ficha."],
  ["¿Hay seguro para el trayecto?","La agencia indica que sus viajes incluyen seguro para el viajero durante el traslado. Consulta las condiciones de tu salida con el equipo."],
  ["¿Hasta cuándo puedo reservar?","La agencia puede recibir consultas mientras haya lugares. Pregunta por la fecha que te interesa para confirmar el cupo."],
  ["¿Puedo celebrar una ocasión especial?","Consulta con el equipo al reservar si viajas por un cumpleaños, aniversario u otra ocasión."]
];
const whenOptions=[["semana","Entre semana"],["weekend:sabado","Este sábado"],["weekend:domingo","Este domingo"]];
const daysOptions = [["","Cualquier duración"],["1","1 día"],["2+","2 días o más"]];
let visibleCards = 12;
let previousRoute = "";
let atlasControl;
let syncedCatalog=false;
let chatSession = freshChat();
let comparison=[];
let comparisonReturn="#viajes";
let suitcaseObserver;
let galleryTimer;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g,char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
}
const e = escapeHTML;
const href = (name, filters = {}) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([,value]) => value !== "" && value != null));
  const query = params.toString();
  return "#" + name + (query ? "?" + query : "");
};
function route() {
  const fragment = location.hash.slice(1) || "inicio";
  const split = fragment.indexOf("?");
  const path = split < 0 ? fragment : fragment.slice(0,split);
  const params = new URLSearchParams(split < 0 ? "" : fragment.slice(split+1));
  const [name,id] = path.split("/");
  return {name,id,params:Object.fromEntries(params.entries())};
}
function go(name, params={}) {
  const target = href(name,params);
  if (target === location.hash) render();
  else location.hash = target;
}
function drop(filters, ...keys) {
  const next = {...filters};
  for (const key of keys) delete next[key];
  return next;
}
function options(values, selected = "") {
  return values.map(([value,label]) => '<option value="' + e(value) + '"' + (String(value) === String(selected) ? " selected" : "") + ">" + e(label) + "</option>").join("");
}
function select(name, label, values, current = "", id = name) {
  return '<div><label for="' + e(id) + '">' + e(label) + '</label><select name="' + e(name) + '" id="' + e(id) + '">' + options(values,current) + "</select></div>";
}
function whenValue(filters) {
  return filters.period==="weekend" ? "weekend:"+(filters.day||"") : filters.day;
}
function whenLabel(filters) {
  const choice=whenOptions.find(([key])=>key===whenValue(filters));
  if (choice) return choice[1];
  if (filters.period==="weekend") return "Este fin de semana";
  return {viernes:"Viernes",sabado:"Sábado",domingo:"Domingo"}[filters.day]||"";
}
function whenCriteria(value) {
  return value?.startsWith("weekend:") ? {period:"weekend",day:value.split(":")[1]} : value ? {day:value} : {};
}
function whenSelect(filters={},id="cuando") {
  const current=whenValue(filters);
  const value=whenOptions.some(([key])=>key===current) ? current : "";
  return `<div><label for="${id}">Cuándo</label><select name="cuando" id="${id}">
    <option value="" disabled hidden${value?"":" selected"}>${e(value?"Seleccionar":whenLabel(filters)||"Seleccionar")}</option>${options(whenOptions,value)}</select></div>`;
}
function input(name,label,value="",attrs="",classes="") {
  return '<div class="' + e(classes) + '"><label for="f-' + e(name) + '">' + e(label) + '</label><input id="f-' + e(name) + '" name="' + e(name) + '" value="' + e(value) + '" ' + attrs + "></div>";
}
function photo(url,alt,extra="",fallback="") {
  const alternate=fallback&&fallback!==url ? ' data-foto-alterna="'+e(startup.asset(fallback))+'"' : "";
  return '<img src="' + e(startup.asset(url)) + '" alt="' + e(alt) + '"' + alternate + ' ' + extra + ">";
}
function action(label,url,classes="pino",other="") {
  return '<a class="boton ' + classes + '" href="' + e(url) + '" ' + other + ">" + e(label) + "</a>";
}
function newTab(label,url,classes="borde") {
  return action(label,url,classes,'target="_blank" rel="noopener noreferrer"');
}
function card(group, travelers="", reason="") {
  const first = group[0];
  const cheapest = Math.min(...group.map(v => v.price));
  const summary = group.length === 1 ? D.dateText(first.date,"short") : group.length + " salidas · " + D.dateText(first.date,"short");
  const price = (group.some(t => t.price !== cheapest) ? "Desde " : "") + D.formatPrice(cheapest);
  return '<a class="tarjeta" href="' + e(href("salida/" + first.id,{count:travelers})) + '"><div class="foto">' + photo(first.image,"",'loading="lazy" decoding="async"',first.fallbackImage) + '<span class="pildora">' + e(first.category) + '</span></div><div class="tarjeta-body"><p class="secundario">' + e(summary) + " · " + D.tripDays(first.days) + '</p><h3>' + e(first.title) + '</h3><div class="tarjeta-datos"><span>' + e(travelers ? "Por persona" : "Ver salida") + '</span><strong>' + e(price) + '</strong></div>' + (reason ? '<p class="motivo-viaje">'+e(reason)+'</p>' : '') + '</div></a>';
}
const comparisonURL=()=>href("comparar",{salidas:comparison.join(",")});

function compareControls(trip) {
  const selected=comparison.includes(trip.id);
  return `<div class="comparacion-acciones">
    <button type="button" class="boton borde compacto" data-comparar="${e(trip.id)}" aria-pressed="${selected}" aria-label="${e("Comparar "+trip.title+" · "+D.dateText(trip.date,"short"))}">Comparar</button>
    <a class="texto-link" data-comparar-enlace="${e(trip.id)}" href="${e(comparisonURL())}"${selected?"":" hidden"}>Ver comparación</a>
    <p class="comparacion-aviso" role="status"></p></div>`;
}

function updateComparison() {
  for (const button of document.querySelectorAll("button[data-comparar][aria-pressed]")) {
    button.setAttribute("aria-pressed",String(comparison.includes(button.dataset.comparar)));
  }
  for (const link of document.querySelectorAll("a[data-comparar-enlace]")) {
    const id=link.dataset.compararEnlace;
    link.hidden=id ? !comparison.includes(id) : !comparison.length;
    link.href=comparisonURL();
    if (!id) link.textContent="Comparar ("+comparison.length+")";
  }
}

function renderComparison() {
  const selected=comparison.map(id=>byId.get(id)).filter(Boolean);
  const cards=selected.map(trip=>{
    const places=Atlas.destinations(trip);
    const location=[...new Set(places.map(place=>{
      if (place.name==="Destino por confirmar") return place.state+" · localidad por confirmar";
      const label=place.name===place.state?place.state:place.name+", "+place.state;
      return label+(place.approximate?" (ubicación aproximada)":"");
    }))].join(" · ");
    const mapPlace=places.find(place=>!place.approximate)||places[0];
    const mapKey=mapPlace?.approximate?"estado:"+mapPlace.state:mapPlace?.id;
    return `<article class="comparacion-viaje">
      ${photo(trip.image,"",'loading="lazy" decoding="async"',trip.fallbackImage)}
      <div class="comparacion-datos"><h2>${e(trip.title)}</h2>
        <dl><div><dt>Lugar</dt><dd>${e(location||"Por confirmar")}</dd></div>
            <div><dt>Fecha</dt><dd>${e(D.dateText(trip.date))}</dd></div>
            <div><dt>Duración</dt><dd>${e(D.tripDays(trip.days))}</dd></div>
            <div class="comparacion-precio"><dt>Precio por persona</dt><dd>${D.formatPrice(trip.price)} MXN</dd></div></dl>
        <div class="flex">${action("Ver ficha",href("salida/"+trip.id),"pino compacto")}
          ${mapKey?action("Ver en el mapa",href("mapa",{mapa:mapKey}),"borde compacto"):""}</div>
        <button class="boton claro compacto comparacion-quitar" type="button" data-comparar="${e(trip.id)}">Quitar opción</button>
      </div></article>`;
  });
  const hint=selected.length<2?"Elige al menos dos salidas para comparar.":"";
  main.innerHTML=pageHeading("Comparar escapadas",hint,"cabecera-recomendaciones")+`<section class="envoltura comparador" aria-label="Salidas seleccionadas">
    <div class="comparador-cabezal">${action("Volver a los viajes",comparisonReturn,"borde compacto")}</div>
    ${selected.length<comparison.length?'<p class="secundario">Hay salidas seleccionadas que el catálogo aún no encuentra.</p>':""}
    ${cards.length?'<div class="comparacion-grid">'+cards.join("")+'</div>':""}</section>`;
}

function pageHeading(title,description,variant="") {
  return '<section class="envoltura cabecera-pagina '+ e(variant) +'"><h1>' + e(title) + '</h1>' + (description ? '<p class="secundario">' + e(description) + '</p>' : '') + '</section>';
}

function breakLinks() {
  return breaks.map(([title,subtitle,filters,cover])=>`<a class="tipo-break" href="${e(href("viajes",filters))}">
    ${photo(cover,"",'loading="lazy" decoding="async"')}<span><strong>${e(title)}</strong><small>${e(subtitle)}</small></span>
  </a>`).join("");
}

function featuredCards(source) {
  return D.groupsFor(source).slice(0,6).map(group=>card(group)).join("");
}

function renderHome(selection) {
  const upcoming = D.filterTrips(trips,{period:"upcoming"});
  main.innerHTML = `
    <section class="portal-intro envoltura" aria-labelledby="titulo-inicio">
      <div><p class="portal-origen"><span></span> Salidas desde CDMX y Estado de México</p>
        <h1 id="titulo-inicio">México, <em>más cerca.</em></h1></div>
      <div class="portal-acciones"><p>Recorre el mapa, encuentra tu próxima escapada y revisa qué fechas están publicadas.</p>
        <div class="flex">${action("Ver viajes",href("viajes"),"accion")}<button class="boton borde" type="button" data-chat>Ayúdame a elegir</button></div></div>
    </section>
    ${window.DTBAtlas ? window.DTBAtlas.markup() : ""}
    <div class="envoltura portal-catalogo">
      <form id="buscar-inicio" class="busqueda-directa form-linea" aria-label="Buscar salidas">
        ${input("q","¿A dónde quieres ir?","",'type="search" placeholder="Ej. Huasteca Potosina"',"campo-buscar")}
        ${whenSelect({},"cuando-inicio")}
        ${select("category","Tipo de viaje",[["","Cualquier tipo"],...categoryOptions],"","home-category")}
        <button class="boton pino" type="submit">Buscar viajes</button>
      </form>
      <section class="seccion" aria-labelledby="titulo-breaks">
        <div class="encabezado-seccion"><h2 id="titulo-breaks">Nuestros breaks</h2></div>
        <div class="tipos-break">${breakLinks()}</div>
      </section>
      <section class="seccion" id="proximas-salidas"${upcoming.length?"":" hidden"}>
        <div class="encabezado-seccion"><h2>Próximas salidas</h2><div class="flex">
          <button type="button" class="boton borde compacto" data-destacadas="-1" aria-controls="carrusel-salidas" aria-label="Ver salidas anteriores">‹</button>
          <button type="button" class="boton borde compacto" data-destacadas="1" aria-controls="carrusel-salidas" aria-label="Ver más salidas">›</button>
          ${action("Ver calendario",href("viajes",{view:"calendar"}),"borde")}</div></div>
        <div id="carrusel-salidas" class="destacadas">${featuredCards(upcoming)}</div></section>
    </div>
    <section class="bloque-editorial seccion"><div class="envoltura editorial">
      <div class="foto">${photo(groupPhoto,"Grupo de DaT Un Break durante un recorrido en la Huasteca Potosina",'loading="lazy" decoding="async"')}</div>
      <div><div class="como-viajamos-cabecera"><h2>Viajes en grupo</h2>${photo(agencyAssets+"maleta.png","",'id="maleta" loading="lazy" decoding="async"')}</div>
        <dl class="como-viajamos"><div><dt>Coordinación</dt><dd>El equipo acompaña al grupo durante el recorrido.</dd></div><div><dt>Traslado</dt><dd>Revisa en la ficha los puntos de salida publicados.</dd></div><div><dt>Precio e inclusiones</dt><dd>Consulta las actividades, el precio por persona y el total de tu grupo antes de escribir a la agencia.</dd></div></dl>
        <div class="flex">${action("Conoce al equipo",href("nosotros",{seccion:"equipo"}),"borde")}</div></div>
    </div></section>
    <section class="envoltura seccion" aria-labelledby="titulo-viajeros">
      <div class="encabezado-seccion"><h2 id="titulo-viajeros">Nuestros viajeros</h2></div>
      <div class="viajeros-voces">
        <blockquote>${photo(agencyAssets+"testimonio.svg","",'class="testimonio-original" loading="lazy"')}<p>«Todo salió increíble y el grupo fue lo máximo.»</p><footer>Mariana G.</footer></blockquote>
        <blockquote>${photo(agencyAssets+"testimonio.svg","",'class="testimonio-original" loading="lazy"')}<p>«Se nota que le ponen corazón a todo»</p><footer>Luis Garcia Z.</footer></blockquote>
        <blockquote>${photo(agencyAssets+"testimonio.svg","",'class="testimonio-original" loading="lazy"')}<p>«Todo súper bien organizado y cero estrés.»</p><footer>Fer L.</footer></blockquote>
      </div>
      <p class="espacio secundario">Testimonios publicados por DaT Un Break.</p>
    </section>
    <section class="envoltura novedades" aria-labelledby="titulo-novedades">
      <div><h2 id="titulo-novedades">Novedades de DaT Un Break</h2><p>Consulta las fechas que la agencia ha publicado para las próximas escapadas.</p></div>
      ${action("Ver agenda",href("viajes",{view:"calendar"}),"borde")}
    </section>`;
  if ("IntersectionObserver" in window&&!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    suitcaseObserver=new IntersectionObserver(([entry])=>{
      entry.target.classList.toggle("maleta-visible",entry.isIntersecting);
    });
    suitcaseObserver.observe(main.querySelector("#maleta"));
  }
  try {
    atlasControl=window.DTBAtlas?.mount(main.querySelector(".atlas"),trips,href,selection,compareControls);
  } catch (error) {
    console.warn("DaT Un Break: mapa no disponible",error);
  }
}

function filterForm(filters) {
  const validatedDate = D.dateValid(filters.date || "") ? filters.date : "";
  const origins=[...new Set(trips.flatMap(trip=>trip.origins))].sort((a,b)=>a.localeCompare(b,"es-MX"));
  return `<form class="panel filtros campos" id="filtrar"><h2>Filtros</h2>
    ${input("q","Destino o actividad",filters.q,'type="search" placeholder="Ej. Chachalacas"',"campo-buscar")}
    ${whenSelect(filters)}
    ${input("date","Fecha exacta",validatedDate,'type="date"')}
    ${select("category","Tipo de viaje",[["","Cualquier tipo"],...categoryOptions],filters.category)}
    ${origins.length ? select("origin","Abordaje publicado",[["","Cualquier zona"],...origins.map(origin=>[origin,origin])],filters.origin) : ""}
    ${filters.mapa ? '<input type="hidden" name="mapa" value="' + e(filters.mapa) + '">' : ""}
    ${filters.count ? '<input type="hidden" name="count" value="' + D.amount(filters.count) + '">' : ""}
    ${filters.month ? '<input type="hidden" name="month" value="' + e(filters.month) + '">' : ""}
    ${select("days","Duración",daysOptions,filters.days)}
    ${input("budget","Máximo por persona (MXN)",filters.budget,'type="number" min="1" max="100000" inputmode="numeric" placeholder="Ej. 1200"')}
    ${select("sort","Orden",[["","Por fecha"],["price","Menor precio"]],filters.sort)}
    <button class="boton pino" type="submit">Aplicar filtros</button>${action("Limpiar",href("viajes",filters.view ? {view:filters.view}:{}),"claro compacto")}
    <a class="texto-link filtro-abordaje" href="#faq?tema=abordaje">Cómo consultar los puntos de abordaje</a>
  </form>`;
}

function matchingTrips(filters) {
  return D.filterTrips(trips,{...filters,period:filters.period||"upcoming"}).filter(trip=>Atlas.matches(trip,filters.mapa));
}

function calendar(filters, result) {
  const firstDate = result[0]?.date || trips[0]?.date || D.today();
  const found = firstDate.slice(0,7);
  const active = /^\d{4}-\d{2}$/.test(filters.month || "") && D.dateValid(filters.month + "-01") ? filters.month : found;
  const monthDate = D.dateFrom(active + "-01");
  const move = amount => new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth()+amount, 1, 12)).toISOString().slice(0,7);
  const length = new Date(Date.UTC(monthDate.getUTCFullYear(),monthDate.getUTCMonth()+1,0,12)).getUTCDate();
  const offset = (monthDate.getUTCDay()+6)%7;
  const counts = new Map();
  const monthTrips = matchingTrips({...drop(filters,"date","month"),month:active});
  for (const t of monthTrips) counts.set(t.date,(counts.get(t.date) || 0)+1);
  const change = month => href("viajes",{...drop(filters,"date"),month,view:"calendar"});
  const cells = Array.from({length},(_,index) => {
    const day = index+1;
    const date = active + "-" + String(day).padStart(2,"0");
    const tally = counts.get(date) || 0;
    if (!tally) return '<span class="calendar-dia">' + day + '</span>';
    return '<a class="calendar-dia con-salidas" href="' + e(href("viajes",{...filters,date,month:active,view:"calendar"})) + '" aria-label="' + e(D.dateText(date) + ", " + tally + (tally===1 ? " salida" : " salidas")) + '"' + (filters.date === date ? ' aria-current="date"' : '') + '><span>' + day + '</span><small>' + tally + '</small></a>';
  }).join("");
  return `<section class="panel calendario" aria-label="Calendario de salidas"><div class="mes-cabecera">${action("Anterior",change(move(-1)),"claro compacto")}<h2>${e(D.monthText(active))}</h2>${action("Siguiente",change(move(1)),"claro compacto")}</div>
  <div class="calendario-grid">${["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(label=>'<span class="calendar-label">'+label+'</span>').join("")}${"<span></span>".repeat(offset)}${cells}</div>
  ${filters.date ? '<div class="espacio">' + action("Quitar el día",href("viajes",{...drop(filters,"date"),month:active,view:"calendar"}),"claro compacto") + "</div>" : ""}
  </section>`;
}

function filterSummary(filters, count) {
  return [
    filters.mapa ? Atlas.title(filters.mapa):"",filters.category,filters.origin,filters.date ? D.dateText(filters.date,"short"):"",
    !filters.date&&/^\d{4}-\d{2}$/.test(filters.month||"")&&D.dateValid(filters.month+"-01") ? D.monthText(filters.month) : "",
    whenLabel(filters),
    Number(filters.budget)>0 ? "Hasta " + D.formatPrice(Number(filters.budget)) + " por persona":"",
    Number(count)>0 ? D.amount(count) + (D.amount(count)===1 ? " viajero" : " viajeros") : ""
  ].filter(Boolean);
}

function renderCatalog(name, raw) {
  const isAdvice = name === "recomendaciones";
  const filters = drop(raw,"point");
  if (filters.origin) filters.origin=Atlas.normalizeOrigins([filters.origin])[0];
  if (filters.mapa?.startsWith("referencia:")) trips.forEach(trip=>Atlas.destinations(trip));
  filters.mapa=Atlas.canonicalKey(filters.mapa);
  const searchedPlace=Atlas.findPlaces(filters.q,trips,{whole:true})[0];
  if (searchedPlace) {
    filters.mapa=searchedPlace;
    delete filters.q;
  }
  if (!D.dateValid(filters.date || "")) delete filters.date;
  const filtered = matchingTrips(filters);
  const groups = D.groupsFor(filtered);
  const shown = groups.slice(0,visibleCards);
  const headingText = isAdvice ? "Viajes recomendados" : (filters.mapa ? Atlas.title(filters.mapa) : "Próximos viajes");
  const tripLabels = filterSummary(filters,isAdvice ? filters.count : "");
  const description = isAdvice ? "" : "Consulta las fechas y precios que publicó la agencia.";
  const dest = (view) => href("viajes",{...filters,view});
  const reasons=filterSummary(filters).slice(0,3);
  const reason=isAdvice ? (reasons.length ? reasons.join(" · ") : "Próxima salida publicada") : "";
  const results = shown.map(group => `<article class="opcion-viaje">${card(group,filters.count,reason)}${compareControls(group[0])}</article>`).join("");
  const advActions = isAdvice ? '<div class="envoltura flex recomendaciones-resumen">' + tripLabels.map(text => '<span class="pildora">' + e(text) + '</span>').join("") + ' <button type="button" class="boton borde compacto" data-chat>Ajustar con el asistente</button></div>' : "";
  main.innerHTML = pageHeading(headingText,description,isAdvice?"cabecera-recomendaciones":"") + advActions + `
    <div class="envoltura catalogo-diseno${isAdvice ? " sin-filtros" : ""}">
      ${isAdvice ? "" : filterForm(filters)}
      <section aria-label="Resultados de viajes">
        <div class="resultado-cabecera">
          <strong>${filtered.length} ${filtered.length === 1 ? "salida" : "salidas"}${groups.length !== filtered.length ? " · " + groups.length + " tours" : ""}</strong>
          <div class="vistas">${isAdvice ? action("Editar filtros",href("viajes",filters),"claro compacto") : `<a class="boton claro compacto vista-btn" href="${e(dest("list"))}" ${filters.view !== "calendar" ? 'aria-current="true"' : ""}>Lista</a><a class="boton claro compacto vista-btn" href="${e(dest("calendar"))}" ${filters.view === "calendar" ? 'aria-current="true"' : ""}>Calendario</a>`}</div>
        </div>
        ${filters.view==="calendar" && !isAdvice ? calendar(filters,filtered) : ""}
        ${results ? '<div class="lista-viajes">' + results + '</div>' : '<div class="panel"><h2>Sin salidas que coincidan</h2><p>Puedes cambiar la fecha, el tipo de viaje o el presupuesto.</p><div class="flex espacio">' + action("Ver todas","#viajes","pino") + newTab("Consultar por WhatsApp",D.whatsApp({filters, count:D.amount(filters.count),name:isAdvice ? chatSession.name : ""})) + '</div></div>'}
        ${groups.length>shown.length ? '<div class="mas"><button type="button" class="boton borde" data-more>Mostrar más viajes</button></div>' : ""}
      </section>
    </div>`;
}

function detailSections(trip) {
  const paragraphs = trip.description.map(line => "<p>" + e(line) + "</p>").join("");
  const accordions = trip.sections.map(([title,lines]) => {
    const label = D.standard(title);
    const showMap = /abordaje|ascenso|puntos de/.test(label);
    const sectionTitle=title.normalize("NFKC").replace(/\b(?:edo\.?\s*(?:de\s*)?m[eé]x(?:ico)?\.?|edomex)\s*$/i,"Estado de México");
    return "<details><summary>" + e(sectionTitle) + "</summary>" + lines.map(line => {
      if (/^[📍📌]/u.test(line) && showMap) {
        const name = line.replace(/^[📍📌]\s*/u,"");
        return '<p><a class="texto-link" href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(name + " México") + '" rel="noopener noreferrer" target="_blank">' + e(name) + "</a></p>";
      }
      return "<p>" + e(line) + "</p>";
    }).join("") + "</details>";
  }).join("");
  if (paragraphs || accordions) return '<div class="texto-ficha"><h2>Información del viaje</h2>' + paragraphs + accordions + "</div>";
  return '<div class="texto-ficha"><h2>Información del viaje</h2><p class="secundario">Consulta el itinerario y los puntos de salida con la agencia.</p></div>';
}

function renderDetail(trip) {
  const allDates = trips.filter(t => D.standard(t.title) === D.standard(trip.title));
  const images = [trip.image,...trip.gallery];
  const reservedQuantity = route().params.count || 1;
  const mapped=Atlas.destinations(trip);
  const dup = new Map();
  const dates = allDates.map(t => {
    const count = (dup.get(t.date) || 0) + 1;
    dup.set(t.date,count);
    return [t.id,D.dateText(t.date) + " · " + D.formatPrice(t.price) + (count > 1 ? " (opción " + count + ")" : "")];
  });
  main.innerHTML = `
    <div class="envoltura migas"><a class="texto-link" href="#viajes">Próximos viajes</a></div>
    <article class="envoltura ficha">
      <div class="flex"><span class="pildora">${e(trip.category)}</span><span class="pildora neutra">${D.tripDays(trip.days)}</span>${mapped.length ? '<span class="pildora neutra">' + e([...new Set(mapped.map(place=>place.state))].join(" · ")) + '</span>' : ""}</div>
      <h1>${e(trip.title)}</h1>
      <div class="ficha-rapida"><p>${e(D.dateText(trip.date,"short"))} · <strong>${D.formatPrice(trip.price)} MXN</strong> por persona</p><button type="button" class="boton compacto accion" data-ver-reserva>Ver opciones</button></div>
      <div class="ficha-diseno">
        <section class="galeria" aria-label="Galería del viaje"><div class="foto">${photo(trip.image,trip.title,'id="imagen-viaje" fetchpriority="high"',trip.fallbackImage)}</div>
          ${images.length > 1 ? `<div class="galeria-controles">
            <button type="button" class="boton borde compacto" data-galeria-paso="-1" aria-label="Foto anterior">‹</button>
            <button type="button" class="boton borde compacto" id="galeria-reproducir">Reproducir fotos</button>
            <button type="button" class="boton borde compacto" data-galeria-paso="1" aria-label="Foto siguiente">›</button>
            <span id="galeria-posicion" class="secundario">1 de ${images.length}</span>
          </div><div class="miniaturas" aria-label="Miniaturas">${images.map((image,index)=>'<button type="button" class="miniatura" aria-label="Foto '+(index+1)+'" aria-pressed="'+(index===0)+'" data-photo="'+e(image)+'">'+photo(image,"",'loading="lazy"')+'</button>').join("")}</div>` : ""}</section>
        <aside class="panel reserva-panel" id="resumen-salida" tabindex="-1" aria-label="Resumen de la salida">
          <p class="precio-grande">${D.formatPrice(trip.price)}</p><p class="secundario">MXN por persona</p>
          <form id="plan-salida" class="campos" data-trip="${trip.id}">
            ${select("fecha","Fecha de salida",dates,trip.id,"plan-fecha")}
            ${select("count","Viajeros",Array.from({length:12},(_,i)=>[i+1,String(i+1)]),D.amount(reservedQuantity),"plan-count")}
          </form>
          <div class="monto-total"><span>Total del grupo</span><strong id="total-grupo">${D.formatPrice(trip.price * D.amount(reservedQuantity))} MXN</strong></div>
          <p class="secundario">Confirma disponibilidad y punto de salida con la agencia.</p>
          <div class="espacio"><a class="boton accion" id="plan-whatsapp" href="${e(D.whatsApp({trip,count:D.amount(reservedQuantity),name:chatSession.name}))}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a>
          <button type="button" class="boton borde" data-chat data-trip="${trip.id}">Preguntar sobre este viaje</button></div>
          ${compareControls(trip)}
        </aside>
        ${detailSections(trip)}
      </div>
    </article>`;
}



function renderAbout() {
  main.innerHTML = pageHeading("Nosotros","DaT Un Break organiza viajes en grupo desde CDMX y Estado de México.") + `
    <section class="envoltura historia-dat">
      <h2>Así empezó</h2><p>Eder quería compartir su gusto por recorrer México. Con el tiempo se sumaron más viajeros y coordinadores. Hoy DaT Un Break organiza escapadas a pueblos, playas, balnearios y rutas de senderismo.</p>
      <p class="espacio"><a class="texto-link" href="#nosotros?seccion=equipo">Conoce al equipo</a></p>
    </section>
    <section class="envoltura seccion equipo-dat" id="equipo" aria-labelledby="titulo-equipo">
      <div class="encabezado-seccion"><div><h2 id="titulo-equipo" tabindex="-1">El equipo</h2><p>Conoce a quienes coordinan y acompañan los viajes de DaT Un Break.</p></div>
        ${newTab("Hablar con el equipo",D.whatsApp())}</div>
      <div class="equipo-grid">${crew.map(([name,file])=>`<figure>${photo(agencyAssets+file,"",'loading="lazy" decoding="async"')}<figcaption>${e(name)}</figcaption></figure>`).join("")}</div>
    </section>
    <section class="seccion bloque-editorial"><div class="envoltura encabezado-seccion"><div><h2>Fotos y videos de los viajes</h2><p>Conoce los destinos y al equipo en sus redes.</p></div><div class="flex">${newTab("Instagram",social.instagram)}${newTab("Facebook",social.facebook)}${newTab("TikTok",social.tiktok)}</div></div></section>`;
}

function renderFaq(topic) {
  main.innerHTML = pageHeading("Preguntas frecuentes","Información para elegir una salida y planear el viaje.") + '<section class="envoltura preguntas">' +
    questions.map(([title,body],index) => '<details'+(index===2?' id="abordaje"'+(topic==="abordaje"?" open":""):"")+"><summary>" + e(title) + "</summary><p>" + e(body) + "</p></details>").join("") +
    '<div class="espacio flex"><button class="boton pino" type="button" data-chat>Pregúntale al asistente</button>' + newTab("Consultar a la agencia",D.whatsApp()) + '</div></section>';
}

function renderPrivacy() {
  main.innerHTML = pageHeading("Aviso de privacidad","Información sobre esta demostración y el contacto con DaT Un Break.") +
    '<section class="envoltura preguntas"><div class="panel"><h2>Uso del asistente</h2><p>El texto que escribes se usa durante la sesión en tu navegador. El catálogo y las fotos pueden cargar desde sus fuentes públicas.</p><h2 class="espacio">Contacto y reserva</h2><p>Si abres WhatsApp, tú eliges qué datos compartes con la agencia. Los pagos y las reservas los gestiona el equipo de DaT Un Break.</p></div></section>';
}

function renderFooter() {
  document.querySelector("#pie").innerHTML = `<div class="envoltura">
    <div class="pie-contenido">
     <div class="pie-intro"><a class="marca" href="#inicio" aria-label="DaT Un Break, inicio">${photo("assets/marca.webp","DaT Un Break",'class="wordmark"')}</a><p>Viajes desde Ciudad de México y Estado de México.</p></div>
     <div><h3>Explora</h3><nav aria-label="Menú del pie"><a href="#viajes">Próximos viajes</a><a href="#nosotros">Nosotros</a><a href="#faq">Preguntas frecuentes</a><a href="#privacidad">Aviso de privacidad</a></nav></div>
     <div><h3>Contacto</h3><nav aria-label="Contacto y redes"><a href="${e(D.whatsApp())}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a href="mailto:datunbrake@hotmail.com">Correo</a><a href="${social.instagram}" target="_blank" rel="noopener noreferrer">Instagram</a><a href="${social.facebook}" target="_blank" rel="noopener noreferrer">Facebook</a><a href="${social.tiktok}" target="_blank" rel="noopener noreferrer">TikTok</a></nav></div>
    </div>
    <small>${syncedCatalog?"Catálogo público de DaT Un Break · Precios y salidas publicados por la agencia.":`Demo de DaT Un Break · Catálogo público consultado el ${e(D.dateText(snapshot))}.`}</small>
  </div>`;
}

function render(options={}) {
  const {name,id,params} = route();
  if (name==="comparar"&&params.salidas!==undefined) {
    comparison=[...new Set(params.salidas.toLowerCase().split(",").filter(value=>/^[a-f0-9]{24}$/.test(value)))].slice(0,3);
  }
  atlasControl?.destroy();
  atlasControl=undefined;
  suitcaseObserver?.disconnect();
  stopGallery();
  closeMenu();
  const navigation = name==="salida"||name==="reserva"||name==="recomendaciones" ? "viajes" : name;
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav===navigation) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  const titles={inicio:"Escapadas desde CDMX",viajes:"Próximos viajes",recomendaciones:"Viajes recomendados",mapa:"Mapa de destinos",comparar:"Comparar escapadas",nosotros:"Nosotros",faq:"Preguntas frecuentes",privacidad:"Aviso de privacidad"};
  document.title=(byId.get(id)?.title || titles[name] || "Escapadas desde CDMX") + " · DaT Un Break";
  const activeHash = location.hash;
  if (activeHash !== previousRoute) visibleCards = 12;
  if (name==="viajes" || name==="recomendaciones") {
    comparisonReturn=location.hash;
    renderCatalog(name,params);
  }
  else if (name==="comparar") renderComparison();
  else if ((name==="salida"||name==="reserva") && byId.has(id)) renderDetail(byId.get(id));
  else if (name==="nosotros") renderAbout();
  else if (name==="faq") renderFaq(params.tema);
  else if (name==="privacidad") renderPrivacy();
  else if (id) main.innerHTML=pageHeading("Viaje no disponible","Puedes encontrar otras salidas en el catálogo.")+'<div class="envoltura seccion">'+action("Ver viajes","#viajes")+'</div>';
  else renderHome(params.mapa);
  updateComparison();
  if (activeHash !== previousRoute && !options.keepScroll) {
    if (activeHash === "#contenido") main.focus();
    else if (name==="mapa") main.querySelector("#mapa-destinos")?.scrollIntoView({behavior:"instant"});
    else if (name==="nosotros"&&params.seccion==="equipo") showTeam();
    else if (name==="faq"&&params.tema==="abordaje") main.querySelector("#abordaje")?.scrollIntoView({behavior:"instant"});
    else window.scrollTo({top:0,behavior:"instant"});
  }
  previousRoute=activeHash;
}

function showTeam() {
  const heading=main.querySelector("#titulo-equipo");
  if (!heading) return;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:"start",behavior:"instant"});
}

function stepFeatured(direction) {
  const track=main.querySelector("#carrusel-salidas");
  const [first,next]=track.children;
  if (!next) return;
  const limit=track.scrollWidth-track.clientWidth;
  const step=Math.abs(next.offsetLeft-first.offsetLeft);
  const end=direction>0&&track.scrollLeft>=limit-1;
  const start=direction<0&&track.scrollLeft<=1;
  track.scrollTo({
    left:end?0:start?limit:track.scrollLeft+direction*step,
    behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"
  });
}

function selectPhoto(button) {
  const picture=main.querySelector("#imagen-viaje");
  const thumbs=[...main.querySelectorAll("[data-photo]")];
  const src=startup.asset(button.dataset.photo);
  const fallback=byId.get(route().id)?.fallbackImage;
  if (fallback&&startup.asset(fallback)!==src) picture.dataset.fotoAlterna=startup.asset(fallback);
  else delete picture.dataset.fotoAlterna;
  if (picture.src!==src) {
    picture.dataset.animar="true";
    picture.src=src;
  }
  for (const thumb of thumbs) thumb.setAttribute("aria-pressed",String(thumb===button));
  main.querySelector("#galeria-posicion").textContent=(thumbs.indexOf(button)+1)+" de "+thumbs.length;
}

function stepGallery(direction) {
  const thumbs=[...main.querySelectorAll("[data-photo]")];
  if (thumbs.length<2) return;
  const index=thumbs.findIndex(thumb=>thumb.getAttribute("aria-pressed")==="true");
  selectPhoto(thumbs[(index+direction+thumbs.length)%thumbs.length]);
}

function stopGallery() {
  if (!galleryTimer) return;
  clearInterval(galleryTimer);
  galleryTimer=undefined;
  const toggle=main.querySelector("#galeria-reproducir");
  if (toggle) toggle.textContent="Reproducir fotos";
}

const guidedSteps = [
  {key:"name",prompt:"¿Cómo te llamas?", choices:[["","Omitir nombre"]]},
  {key:"category",prompt:"¿Qué tipo de viaje te gustaría?"},
  {key:"day",prompt:"¿Qué días puedes viajar? Puedes elegir abajo o escribir una fecha.",choices:[...whenOptions,["","Cualquier día"]]},
  {key:"count",prompt:"¿Cuántas personas viajan?",choices:[[1,"1 persona"],[2,"2 personas"],[3,"3 personas"],[4,"4 personas"],[5,"5 personas"],[6,"6 personas"]]}
];

function freshChat() {
  return {name:"",filters:{},count:1,step:-1,trip:null,open:false};
}
function chatMessage(text,own=false) {
  const log = document.createElement("p");
  log.className="mensaje" + (own ? " propio" : "");
  log.textContent=text;
  messages.append(log);
  messages.scrollTop=messages.scrollHeight;
}
function chatButton(label,callback,style="claro") {
  const button = document.createElement("button");
  button.type="button";
  button.className="boton "+style;
  button.textContent=label;
  button.addEventListener("click",event=>{
    callback();
    if (event.detail===0&&chatSession.open&&!button.isConnected) {
      document.querySelector("#chat-entrada").focus({preventScroll:true});
    }
  });
  chatActions.append(button);
}
function chatLink(label,url) {
  const link = document.createElement("a");
  link.className="boton borde";
  link.textContent=label;
  link.href=url;
  link.target="_blank";
  link.rel="noopener noreferrer";
  chatActions.append(link);
}

function openChat(trip) {
  if (trip) chatSession.trip=trip;
  if (nativeDialog) {
    if (!chat.open) chat.showModal();
  } else {
    chat.setAttribute("open","");
    chat.setAttribute("data-portatil","");
    chat.setAttribute("role","dialog");
  }
  chatSession.open=true;
  if (!messages.childElementCount) {
    chatMessage("Hola. Escribe un estado, un destino o el tipo de viaje que buscas. Puedes añadir un día o un presupuesto.");
  }
  if (trip) {
    chatMessage("Podemos revisar " + trip.title + " el " + D.dateText(trip.date,"short") + ".");
    chatActions.replaceChildren();
    chatButton("Precio e inclusiones",() => answerTrip(trip,"incluye"));
    chatButton("Buscar otros viajes",() => startGuided());
  } else if (chatSession.step < 0) setChatActions();
  document.querySelector("#chat-entrada").focus();
}
function closeChat() {
  if (nativeDialog) chat.close();
  else chat.removeAttribute("open");
  chatSession.open=false;
}
function setChatActions() {
  chatActions.replaceChildren();
  chatButton("Ayúdame a elegir",startGuided,"pino");
  chatButton("Cómo reservar",() => {
    chatMessage(questions[0][1]);
    chatActions.replaceChildren();
    chatLink("Consultar por WhatsApp",D.whatsApp());
    chatButton("Ayúdame a elegir",startGuided);
  });
  if (Object.keys(chatSession.filters).length) chatButton("Ver recomendaciones",openRecommendations);
}
function openRecommendations() {
  const data={...chatSession.filters,count:chatSession.count};
  if (chatSession.open) closeChat();
  go("recomendaciones",data);
}
function showAdvice() {
  const filters=chatSession.filters;
  const matches=matchingTrips(filters);
  const tripCount=matches.length;
  const labels=filterSummary(filters,chatSession.count>1?chatSession.count:0);
  const first=tripCount ? "Encontré " + tripCount + (tripCount===1 ? " salida." : " salidas.") : "Con esas preferencias no encontré una salida.";
  chatMessage(first + (labels.length ? "\n" + labels.join(" · ") : ""));
  chatActions.replaceChildren();
  const tags=D.tagsFor(filters,chatSession.count).filter(tag=>!tag.startsWith("origen"));
  if (tags.length) {
    const chosen = document.createElement("p");
    chosen.className = "chat-preferencias";
    chosen.dataset.etiquetas = tags.join(",");
    chosen.hidden=true;
    chatActions.append(chosen);
  }
  const state=filters.mapa?.startsWith("estado:")&&Atlas.title(filters.mapa);
  if (state) {
    const choices=new Map();
    for (const trip of matches) {
      for (const place of Atlas.destinations(trip)) {
        if (place.state!==state||place.name==="Destino por confirmar") continue;
        const count=choices.get(place.id)?.count||0;
        choices.set(place.id,{label:place.name,count:count+1});
      }
    }
    for (const [key,{label}] of [...choices].sort(([,a],[,b])=>b.count-a.count).slice(0,4)) {
      chatButton(label,()=>{
        chatMessage(label,true);
        applyCriteria({mapa:key});
      });
    }
  }
  if (!state||Object.keys(filters).some(key=>key!=="mapa")) showDepartures(matches);
  chatButton("Abrir mis recomendaciones",openRecommendations,"pino");
  if (filters.mapa) {
    const mapLink=document.createElement("a");
    mapLink.className="boton borde chat-mapa";
    mapLink.href=href("mapa",{mapa:filters.mapa});
    mapLink.setAttribute("data-chat-ruta","");
    mapLink.textContent="Ver en el mapa";
    chatActions.append(mapLink);
  }
  if (!matches.length) {
    chatButton("Cambiar preferencias",startGuided);
    chatLink("Consultar por WhatsApp",D.whatsApp());
  }
}
function showDepartures(matches) {
  if (!matches.length) return;
  const cards=document.createElement("div");
  cards.className="chat-resultados";
  for (const [trip] of D.groupsFor(matches).slice(0,3)) {
    const link=document.createElement("a");
    const label=document.createElement("strong");
    const detail=document.createElement("small");
    link.href=href("salida/"+trip.id,{count:chatSession.count});
    link.setAttribute("data-chat-ruta","");
    label.textContent=trip.title;
    detail.textContent=D.dateText(trip.date,"short")+" · "+D.formatPrice(trip.price)+" MXN por persona";
    link.append(label,detail);
    cards.append(link);
  }
  messages.append(cards);
  messages.scrollTop=messages.scrollHeight;
}
function applyCriteria(parsed) {
  const {count,...criteria}=parsed;
  if (count) chatSession.count=count;
  if (criteria.q) delete chatSession.filters.mapa;
  if (criteria.mapa) delete chatSession.filters.q;
  if (criteria.date) chatSession.filters=drop(chatSession.filters,"day","period","month");
  else if (criteria.month) chatSession.filters=drop(chatSession.filters,"date","period");
  else if (criteria.day||criteria.period) chatSession.filters=drop(chatSession.filters,"date","day","period");
  if (criteria.period==="weekend") delete chatSession.filters.month;
  chatSession.filters={...chatSession.filters,...criteria};
  chatSession.step=-1;
  chatSession.trip=null;
  showAdvice();
}
function applyGuided(value,label) {
  const step=guidedSteps[chatSession.step];
  if (!step) return;
  chatMessage(label || "Sin preferencia",true);
  if (step.key === "name") chatSession.name=String(value).trim().replace(/^(?:me llamo|mi nombre es|soy)\s+/i,"").slice(0,40);
  else if (step.key === "day") {
    chatSession.filters=drop(chatSession.filters,"day","period","date");
    if (D.dateValid(String(value))) chatSession.filters.date=value;
    else Object.assign(chatSession.filters,whenCriteria(value));
  }
  else if (step.key === "count") chatSession.count=D.amount(value);
  else if (value) chatSession.filters[step.key]=value;
  else delete chatSession.filters[step.key];
  chatSession.step++;
  askGuided();
}
function askGuided() {
  const step=guidedSteps[chatSession.step];
  if (!step) {
    chatSession.step=-1;
    showAdvice();
    return;
  }
  chatMessage(step.prompt);
  chatActions.replaceChildren();
  const choices=step.key==="category"?[...categoryOptions,["","Cualquier tipo"]]:step.choices;
  for (const [value,label] of choices) chatButton(label,() => applyGuided(value,label));
}
function startGuided() {
  chatSession.step=chatSession.name?1:0;
  chatSession.trip=null;
  chatSession.filters={};
  chatSession.count=1;
  askGuided();
}
function answerTrip(trip,topic="precio") {
  const price=trip.title + " cuesta " + D.formatPrice(trip.price) + " MXN por persona.";
  const included=trip.sections.filter(([label])=>/inclu/.test(D.standard(label))).flatMap(([,lines])=>lines);
  const details=(included.length?included:trip.description.filter(line=>/transporte|seguro|coordinador/.test(D.standard(line))))
    .filter(line=>line.length>7&&line.length<210).slice(0,4);
  const summary=topic==="incluye" ? [price,...details].join("\n") : price;
  chatMessage(summary + (topic==="incluye"&&!details.length ? " Consulta las inclusiones en la ficha oficial." : ""));
  chatActions.replaceChildren();
  chatLink("Consultar por WhatsApp",D.whatsApp());
  chatButton("Buscar otras salidas",startGuided);
}

function handleMessage(raw) {
  const clean=D.standard(raw.slice(0,240));
  if (!clean) return;
  const active=guidedSteps[chatSession.step];
  const parsed=D.parseMessage(raw);
  const exact=Atlas.findPlaces(clean,trips,{whole:true});
  const tour=!exact.length&&D.groupsFor(trips).map(([trip])=>D.standard(trip.title)).sort((a,b)=>b.length-a.length)
    .find(title=>title.length>4&&(" "+clean+" ").includes(" "+title+" "));
  const places=exact.length ? exact : tour ? [] : Atlas.findPlaces(clean,trips);
  const guessed=!tour&&!places.length ? Atlas.suggestPlace(clean,trips) : undefined;
  const origin=clean.match(/\b(?:desde|salgo de|sale[n]? de|abordaje en)\s+(.+)/)?.[1].split(/\s+(?:a|hacia|para)\s+/)[0];
  const originMention=origin&&Atlas.findPlaces(origin,trips).length;
  const hasLocation=tour||places.length||guessed;
  if (active?.key==="day" && parsed.date) return applyGuided(parsed.date,raw);
  if (active?.key==="count" && /^\d{1,2}$/.test(clean)) return applyGuided(clean,raw);
  if (active&&!hasLocation&&!originMention) {
    const choices=active.key==="category"?[...categoryOptions,["","Cualquier tipo"]]:active.choices;
    const answer=choices.find(([,label])=>D.standard(label)===clean);
    if (answer) return applyGuided(answer[0],answer[1]);
    if (active.key==="name" && !Object.keys(parsed).length && raw.trim().split(/\s+/).length<=4) return applyGuided(raw,raw);
    if (parsed[active.key]!==undefined && Object.keys(parsed).length===1) return applyGuided(parsed[active.key],raw);
    if (!Object.keys(parsed).length) {
      chatMessage(raw,true);
      chatMessage("Elige una de las opciones de abajo o escribe más detalles sobre tu viaje.");
      return;
    }
    chatSession.step=-1;
  }
  chatMessage(raw,true);
  if (originMention) {
    chatMessage("Si buscas un punto de salida, revísalo en la ficha del tour o consúltalo con la agencia. También puedo buscar viajes por destino.");
    setChatActions();
    chatLink("Consultar por WhatsApp",D.whatsApp());
    return;
  }
  if (/\b(?:cupos?|disponibilidad|(?:hay|quedan?|tienen) lugares|lugares disponibles|lugares quedan|quedan plazas)\b/.test(clean)) {
    chatMessage("El cupo se confirma con la agencia. Puedes consultarlo por WhatsApp.");
    setChatActions();
    chatLink("Consultar cupo por WhatsApp",D.whatsApp());
    return;
  }
  if (chatSession.trip&&!hasLocation&&/\b(precio|cuanto|incluye|costo|abordaje|sale|puntos?|horarios?)\b/.test(clean)) {
    if (/\b(abordaje|sale|puntos?|horarios?)\b/.test(clean)) {
      chatMessage("Consulta la ficha y confirma el punto y la hora con la agencia.");
      chatActions.replaceChildren();
      chatLink("Consultar por WhatsApp",D.whatsApp());
    } else answerTrip(chatSession.trip,clean.includes("incluye")?"incluye":"precio");
    return;
  }
  if (places.length>1||guessed) {
    chatMessage(guessed ? "¿Te refieres a "+Atlas.title(guessed)+"?" : "¿Qué destino quieres ver primero?");
    chatActions.replaceChildren();
    for (const key of (guessed?[guessed]:places.slice(0,4))) {
      chatButton(Atlas.title(key),()=>applyCriteria({...parsed,mapa:key}));
    }
    return;
  }
  if (places.length===1) parsed.mapa=places[0];
  if (tour) parsed.q=tour;
  if (Object.keys(parsed).length) return applyCriteria(parsed);
  if (/\bhasta cuando\b/.test(clean)&&/\breserv/.test(clean)) chatMessage(questions[9][1]);
  else if (/\b(celebr\w*|cumpleanos|aniversario)\b/.test(clean)) chatMessage(questions[10][1]);
  else if (/\b(reserv|anticip|pag|aparta)/.test(clean)) chatMessage(questions[0][1]);
  else if (/\bseguro\b/.test(clean)) chatMessage(questions[8][1]);
  else if (/\b(transporte|autobus|camioneta)\b/.test(clean)) chatMessage(questions[7][1]);
  else if (/\b(abordaje|ascensos?|horarios?)\b/.test(clean)) chatMessage(questions[2][1]);
  else if (/\bincluye\b/.test(clean)) chatMessage("Abre la ficha del tour que te interesa para revisar qué incluye.");
  else if (/\b(mascota|ninos|niños|perro|edad)\b/.test(clean)) chatMessage(questions[3][1]);
  else if (/\b(cancel|reembol)/.test(clean)) chatMessage(questions[6][1]);
  else chatMessage("Prueba con el nombre de un estado o destino, como «Puebla», o con «playa para dos el domingo».");
  setChatActions();
}

function closeMenu() {
  document.querySelector("#menu").classList.remove("abierto");
  document.querySelector("#menu-boton").setAttribute("aria-expanded","false");
}
function updatePlan(form) {
  const trip=byId.get(form.dataset.trip);
  const fields=new FormData(form);
  const count=D.amount(fields.get("count"));
  document.querySelector("#total-grupo").textContent=D.formatPrice(trip.price*count)+" MXN";
}

document.addEventListener("error",event=>{
  const image=event.target, alternate=image.dataset?.fotoAlterna;
  if (!alternate) return;
  delete image.dataset.fotoAlterna;
  image.src=alternate;
},true);
document.addEventListener("load",event=>{
  const picture=event.target;
  if (picture.id!=="imagen-viaje"||!picture.dataset.animar) return;
  delete picture.dataset.animar;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    picture.animate?.([{opacity:.72},{opacity:1}],{duration:220,easing:"ease-out"});
  }
},true);
document.addEventListener("click",event=>{
  const target=event.target.closest("a,button");
  if (!target) return;
  if (target.hash==="#nosotros?seccion=equipo"&&location.hash===target.hash) {
    event.preventDefault();
    showTeam();
  } else if (target.dataset.destacadas) {
    stepFeatured(Number(target.dataset.destacadas));
  } else if (target.dataset.galeriaPaso) {
    stopGallery();
    stepGallery(Number(target.dataset.galeriaPaso));
  } else if (target.id==="galeria-reproducir") {
    if (galleryTimer) stopGallery();
    else {
      stepGallery(1);
      galleryTimer=setInterval(()=>stepGallery(1),3500);
      target.textContent="Pausar fotos";
    }
  } else if (target.dataset.comparar) {
    const id=target.dataset.comparar;
    const notice=target.closest(".comparacion-acciones")?.querySelector(".comparacion-aviso");
    if (comparison.includes(id)) comparison=comparison.filter(value=>value!==id);
    else if (comparison.length<3&&byId.has(id)) comparison.push(id);
    else {
      if (notice) notice.textContent="Puedes comparar hasta tres salidas.";
      return;
    }
    if (notice) notice.textContent="";
    if (route().name==="comparar") go("comparar",{salidas:comparison.join(",")});
    else updateComparison();
  } else if (target.id==="menu-boton") {
    const open=document.querySelector("#menu").classList.toggle("abierto");
    target.setAttribute("aria-expanded",String(open));
  } else if (target.hasAttribute("data-chat")) {
    openChat(byId.get(target.dataset.trip));
  } else if (target.hasAttribute("data-cerrar-chat")||target.hasAttribute("data-chat-ruta")) {
    closeChat();
  } else if (target.hasAttribute("data-ver-reserva")) {
    document.querySelector("#resumen-salida")?.focus({preventScroll:true});
    document.querySelector("#resumen-salida")?.scrollIntoView({block:"start"});
  } else if (target.hasAttribute("data-more")) {
    visibleCards+=12;
    const top=window.scrollY;
    render({keepScroll:true});
    window.scrollTo({top,behavior:"instant"});
    document.querySelector("[data-more]")?.focus({preventScroll:true});
  } else if (target.dataset.photo) {
    stopGallery();
    selectPhoto(target);
  }
});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopGallery();});
document.addEventListener("change",event=>{
  const form=event.target.closest("#plan-salida");
  if (!form) return;
  if (event.target.id==="plan-fecha") go("salida/"+event.target.value,{count:D.amount(new FormData(form).get("count"))});
  else updatePlan(form);
});
document.addEventListener("submit",event=>{
  const form=event.target;
  if (form.id==="buscar-inicio" || form.id==="filtrar") {
    event.preventDefault();
    const params=Object.fromEntries(new FormData(form).entries());
    const {params:before}=route();
    if (params.cuando) Object.assign(params,whenCriteria(params.cuando));
    else if (form.id==="filtrar") {
      params.period=before.period;
      params.day=before.day;
    }
    delete params.cuando;
    if (before.view && form.id==="filtrar") params.view=before.view;
    if (params.date) delete params.month;
    go("viajes",params);
  } else if (form.id==="chat-forma") {
    event.preventDefault();
    const field=document.querySelector("#chat-entrada");
    const message=field.value.trim().slice(0,240);
    if (message) {
      field.value="";
      handleMessage(message);
    }
  }
});
chat.addEventListener("close",()=> { chatSession.open=false; });
chat.addEventListener("keydown",event=>{
  if (!nativeDialog && event.key==="Escape") closeChat();
});
window.addEventListener("hashchange",()=>render());
document.querySelector(".marca").innerHTML=photo("assets/marca.webp","DaT Un Break",'class="wordmark"');
renderFooter();
render();
startup.ready();

function applyLiveCatalog(next) {
  syncedCatalog=true;
  const {name}=route();
  trips.splice(0,trips.length,...next);
  byId.clear();
  for (const trip of trips) {byId.set(trip.id,trip); Atlas.destinations(trip);}
  categoryOptions=D.categories.filter(name=>trips.some(trip=>trip.category===name)).map(name=>[name,name]);
  if (atlasControl) {
    atlasControl.refresh(trips);
    const featured=main.querySelector(".destacadas");
    if (featured) {
      featured.innerHTML=featuredCards(trips);
      featured.closest("section").hidden=!trips.length;
    }
  } else if (!chatSession.open&&["inicio","mapa","viajes","recomendaciones","comparar","salida","reserva"].includes(name)) {
    render({keepScroll:true});
  }
  renderFooter();
}
startup.load("catalogo-vivo.js?v=7")
  .then(()=>window.DTBCatalogoVivo.refresh(snapshotTrips))
  .then(applyLiveCatalog)
  .catch(error=>console.warn("DaT Un Break: se conserva el catálogo local",error));
