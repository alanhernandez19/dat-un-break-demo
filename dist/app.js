"use strict";

const D = window.DTB;
const trips = window.DTB_CATALOGO;
const byId = new Map(trips.map(t => [t.id,t]));
const main = document.querySelector("main");
const chat = document.querySelector("#chat");
const messages = document.querySelector("#chat-mensajes");
const chatActions = document.querySelector("#chat-acciones");
const Atlas = window.DTB_ATLAS;
const startup = window.DTBInicio;
const nativeDialog = typeof chat.showModal === "function";
let categoryOptions = D.categories.filter(name => trips.some(t => t.category === name)).map(name => [name,name]);
const snapshot = "2026-12-08";
const groupPhoto = "assets/foto-0a691bae190a.webp";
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
  ["¿Se puede cancelar?","Las preguntas frecuentes de la agencia indican que no realiza reembolsos por cancelación. Consulta las condiciones aplicables antes de apartar."]
];
const ranges = [["","Cualquier fecha"],["upcoming","Próximas salidas"],["weekend","Este fin de semana"]];
const daysOptions = [["","Cualquier duración"],["1","1 día"],["2+","2 días o más"]];
let visibleCards = 12;
let previousRoute = "";
let atlasControl;
let syncedCatalog=false;
let chatSession = freshChat();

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
function input(name,label,value="",attrs="",classes="") {
  return '<div class="' + e(classes) + '"><label for="f-' + e(name) + '">' + e(label) + '</label><input id="f-' + e(name) + '" name="' + e(name) + '" value="' + e(value) + '" ' + attrs + "></div>";
}
function photo(url,alt,extra="") {
  return '<img src="' + e(startup.asset(url)) + '" alt="' + e(alt) + '" ' + extra + ">";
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
  return '<a class="tarjeta" href="' + e(href("salida/" + first.id,{count:travelers})) + '"><div class="foto">' + photo(first.image,"",'loading="lazy" decoding="async"') + '<span class="pildora">' + e(first.category) + '</span></div><div class="tarjeta-body"><p class="secundario">' + e(summary) + " · " + D.tripDays(first.days) + '</p><h3>' + e(first.title) + '</h3><div class="tarjeta-datos"><span>' + e(travelers ? "Por persona" : "Ver salida") + '</span><strong>' + e(price) + '</strong></div>' + (reason ? '<p class="motivo-viaje">'+e(reason)+'</p>' : '') + '</div></a>';
}
function pageHeading(title,description) {
  return '<section class="envoltura cabecera-pagina"><h1>' + e(title) + '</h1>' + (description ? '<p class="secundario">' + e(description) + '</p>' : '') + '</section>';
}

function renderHome() {
  const upcoming = D.filterTrips(trips,{period:"upcoming"});
  const featured = D.groupsFor(upcoming).slice(0,3);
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
        ${select("period","Cuándo",ranges,"","home-period")}
        ${select("category","Tipo de viaje",[["","Cualquier tipo"],...categoryOptions],"","home-category")}
        <button class="boton pino" type="submit">Buscar viajes</button>
      </form>
      ${featured.length ? `<section class="seccion"><div class="encabezado-seccion"><h2>Próximas salidas</h2>${action("Ver calendario",href("viajes",{view:"calendar"}),"borde")}</div>
        <div class="destacadas">${featured.map(group => card(group)).join("")}</div></section>` : ""}
    </div>
    <section class="bloque-editorial seccion"><div class="envoltura editorial">
      <div class="foto">${photo(groupPhoto,"Grupo de DaT Un Break durante un recorrido en la Huasteca Potosina",'loading="lazy" decoding="async"')}</div>
      <div><h2>Viajes en grupo</h2><p>DaT Un Break organiza desde salidas de un día hasta escapadas de varios días por México.</p><div class="flex">${action("Conoce al equipo","#nosotros","borde")}</div></div>
    </div></section>`;
  try {
    atlasControl=window.DTBAtlas?.mount(main.querySelector(".atlas"),trips,href);
  } catch (error) {
    console.warn("DaT Un Break: mapa no disponible",error);
  }
}

function filterForm(filters, page) {
  const validatedDate = D.dateValid(filters.date || "") ? filters.date : "";
  return `<form class="panel filtros campos" id="filtrar" data-page="${e(page)}"><h2>Filtros</h2>
    ${input("q","Destino o actividad",filters.q,'type="search" placeholder="Ej. Chachalacas"',"campo-buscar")}
    ${select("period","Cuándo",ranges,filters.period)}
    ${input("date","Fecha exacta",validatedDate,'type="date"')}
    ${select("day","Día de la semana",[["","Cualquiera"],["sabado","Sábado"],["domingo","Domingo"],["semana","Entre semana"]],filters.day)}
    ${select("category","Tipo de viaje",[["","Cualquier tipo"],...categoryOptions],filters.category)}
    ${filters.mapa ? '<input type="hidden" name="mapa" value="' + e(filters.mapa) + '">' : ""}
    ${select("days","Duración",daysOptions,filters.days)}
    ${input("budget","Máximo por persona (MXN)",filters.budget,'type="number" min="1" max="100000" inputmode="numeric" placeholder="Ej. 1200"')}
    ${select("sort","Orden",[["","Por fecha"],["price","Menor precio"]],filters.sort)}
    <button class="boton pino" type="submit">Aplicar filtros</button>${action("Limpiar",href("viajes",filters.view ? {view:filters.view}:{}),"claro compacto")}
  </form>`;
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
  const monthTrips = D.filterTrips(trips, {...drop(filters,"date","month"),month:active}).filter(trip=>Atlas.matches(trip,filters.mapa));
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
    filters.category,filters.mapa ? Atlas.title(filters.mapa):"",filters.date ? D.dateText(filters.date,"short"):"",
    {sabado:"Sábado",domingo:"Domingo",semana:"Entre semana"}[filters.day],
    filters.period === "weekend" ? "Este fin de semana":"",
    Number(filters.budget)>0 ? "Hasta " + D.formatPrice(Number(filters.budget)) + " por persona":"",
    Number(count)>0 ? D.amount(count) + (D.amount(count)===1 ? " viajero" : " viajeros") : ""
  ].filter(Boolean);
}

function renderCatalog(name, raw) {
  const isAdvice = name === "recomendaciones";
  const filters = drop(raw,"point","origin");
  if (filters.mapa?.startsWith("referencia:")) trips.forEach(trip=>Atlas.destinations(trip));
  if (filters.mapa && !Atlas.title(filters.mapa)) delete filters.mapa;
  if (!D.dateValid(filters.date || "")) delete filters.date;
  if (isAdvice && !filters.period && !filters.date) filters.period = "upcoming";
  const filtered = D.filterTrips(trips,filters).filter(trip=>Atlas.matches(trip,filters.mapa));
  const groups = D.groupsFor(filtered);
  const shown = groups.slice(0,visibleCards);
  const headingText = isAdvice ? "Viajes recomendados" : (filters.mapa ? Atlas.title(filters.mapa) : "Próximos viajes");
  const tripLabels = filterSummary(filters,isAdvice ? filters.count : "");
  const description = isAdvice ? "Compara las fechas y precios que coinciden con tus preferencias." : "Consulta las fechas y precios que publicó la agencia.";
  const dest = (view) => href("viajes",{...filters,view});
  const reasons=filterSummary(filters).slice(0,3);
  const reason=isAdvice ? (reasons.length ? reasons.join(" · ") : "Próxima salida publicada") : "";
  const results = shown.map(group => card(group,isAdvice ? filters.count : "",reason)).join("");
  const advActions = isAdvice ? '<div class="envoltura flex recomendaciones-resumen">' + tripLabels.map(text => '<span class="pildora">' + e(text) + '</span>').join("") + ' <button type="button" class="boton borde compacto" data-chat>Ajustar con el asistente</button></div>' : "";
  main.innerHTML = pageHeading(headingText,description) + advActions + `
    <div class="envoltura catalogo-diseno">
      ${filterForm(filters,name)}
      <section aria-label="Resultados de viajes">
        <div class="resultado-cabecera">
          <strong>${filtered.length} ${filtered.length === 1 ? "salida" : "salidas"}${groups.length !== filtered.length ? " · " + groups.length + " destinos" : ""}</strong>
          <div class="vistas">${isAdvice ? action("Ver catálogo","#viajes","claro compacto") : `<a class="boton claro compacto vista-btn" href="${e(dest("list"))}" ${filters.view !== "calendar" ? 'aria-current="true"' : ""}>Lista</a><a class="boton claro compacto vista-btn" href="${e(dest("calendar"))}" ${filters.view === "calendar" ? 'aria-current="true"' : ""}>Calendario</a>`}</div>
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
    return "<details><summary>" + e(title.normalize("NFKC")) + "</summary>" + lines.map(line => {
      if (/^[📍📌]/u.test(line) && showMap) {
        const name = line.replace(/^[📍📌]\s*/u,"");
        return '<p><a class="texto-link" href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(name + " México") + '" rel="noopener noreferrer" target="_blank">' + e(name) + "</a></p>";
      }
      return "<p>" + e(line) + "</p>";
    }).join("") + "</details>";
  }).join("");
  if (paragraphs || accordions) return '<div class="texto-ficha"><h2>Información del viaje</h2>' + paragraphs + accordions + "</div>";
  return '<div class="texto-ficha"><h2>Información del viaje</h2><p class="secundario">Consulta el itinerario y los puntos de salida con la agencia.</p>' + newTab("Ver ficha original",D.sourceURL(trip)) + "</div>";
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
        <div class="galeria"><div class="foto">${photo(trip.image,trip.title,'id="imagen-viaje" fetchpriority="high"')}</div>
          ${images.length > 1 ? '<div class="miniaturas" aria-label="Galería del viaje">' + images.map((image,index) => '<button type="button" class="miniatura" aria-label="Foto ' + (index+1) + '" aria-pressed="' + (index===0) + '" data-photo="' + e(image) + '">' + photo(image,"",'loading="lazy"') + '</button>').join("") + '</div>' : ""}</div>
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
        </aside>
        ${detailSections(trip)}
      </div>
    </article>`;
}



function renderAbout() {
  main.innerHTML = pageHeading("Nosotros","DaT Un Break organiza viajes en grupo desde CDMX y Estado de México.") + `
    <section class="envoltura editorial seccion">
      <div class="foto">${photo(groupPhoto,"Viajeros y coordinadores de DaT Un Break durante la salida a la Huasteca Potosina")}</div>
      <div><p class="micro">DaT Un Break</p><h2>Así empezó</h2><p>Eder quería compartir su gusto por recorrer México. Con el tiempo se sumaron más viajeros y coordinadores. Hoy el equipo organiza escapadas a pueblos, playas, balnearios y rutas de senderismo.</p><p class="espacio">En cada ficha puedes revisar qué incluye la salida y cómo llegar al punto de abordaje. Si tienes dudas, el equipo te puede orientar antes de reservar.</p><div class="flex">${action("Ver viajes","#viajes","accion")}${newTab("Hablar con el equipo",D.whatsApp())}</div></div>
    </section>
    <section class="seccion bloque-editorial"><div class="envoltura encabezado-seccion"><div><h2>Fotos y videos de los viajes</h2><p>Conoce los destinos y al equipo en sus redes.</p></div><div class="flex">${newTab("Instagram",social.instagram)}${newTab("Facebook",social.facebook)}${newTab("TikTok",social.tiktok)}</div></div></section>`;
}

function renderFaq() {
  main.innerHTML = pageHeading("Preguntas frecuentes","Información para elegir una salida y planear el viaje.") + '<section class="envoltura preguntas">' +
    questions.map(([title,body]) => "<details><summary>" + e(title) + "</summary><p>" + e(body) + "</p></details>").join("") +
    '<div class="espacio flex"><button class="boton pino" type="button" data-chat>Pregúntale al asistente</button>' + newTab("Consultar a la agencia",D.whatsApp()) + '</div></section>';
}

function renderPrivacy() {
  main.innerHTML = pageHeading("Aviso de privacidad","Información sobre esta demostración y el contacto con DaT Un Break.") +
    '<section class="envoltura preguntas"><div class="panel"><p>Las respuestas del asistente se usan durante esta sesión. Si abres WhatsApp, tú decides si quieres enviar el mensaje.</p><p>Para conocer cómo trata los datos la agencia en su sitio oficial, consulta el aviso original.</p><div class="espacio">' + newTab("Ver aviso de DaT Un Break","https://datunbreak.com.mx/aviso-de-privacidad") + '</div></div></section>';
}

function renderFooter() {
  document.querySelector("#pie").innerHTML = `<div class="envoltura">
    <div class="pie-contenido">
     <div class="pie-intro"><a class="marca" href="#inicio" aria-label="DaT Un Break, inicio">${photo("assets/marca.webp","DaT Un Break",'class="wordmark"')}</a><p>Viajes desde Ciudad de México y Estado de México.</p></div>
     <div><h3>Explora</h3><nav aria-label="Menú del pie"><a href="#viajes">Próximos viajes</a><a href="#nosotros">Nosotros</a><a href="#faq">Preguntas frecuentes</a><a href="#privacidad">Aviso de privacidad</a></nav></div>
     <div><h3>Contacto</h3><nav aria-label="Contacto y redes"><a href="${e(D.whatsApp())}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a href="${social.instagram}" target="_blank" rel="noopener noreferrer">Instagram</a><a href="${social.facebook}" target="_blank" rel="noopener noreferrer">Facebook</a><a href="${social.tiktok}" target="_blank" rel="noopener noreferrer">TikTok</a></nav></div>
    </div>
    <small>${syncedCatalog?"Catálogo público de DaT Un Break · Precios y salidas publicados por la agencia.":`Demo de DaT Un Break · Catálogo público consultado el ${e(D.dateText(snapshot))}.`}</small>
  </div>`;
}

function render(options={}) {
  const {name,id,params} = route();
  atlasControl?.destroy();
  atlasControl=undefined;
  closeMenu();
  const navigation = name==="salida"||name==="reserva"||name==="recomendaciones" ? "viajes" : name;
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav===navigation) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  const titles={inicio:"Escapadas desde CDMX",viajes:"Próximos viajes",recomendaciones:"Viajes recomendados",mapa:"Mapa de destinos",nosotros:"Nosotros",faq:"Preguntas frecuentes",privacidad:"Aviso de privacidad"};
  document.title=(byId.get(id)?.title || titles[name] || "Escapadas desde CDMX") + " · DaT Un Break";
  const activeHash = location.hash;
  if (activeHash !== previousRoute) visibleCards = 12;
  if (name==="viajes" || name==="recomendaciones") renderCatalog(name,params);
  else if ((name==="salida"||name==="reserva") && byId.has(id)) renderDetail(byId.get(id));
  else if (name==="nosotros") renderAbout();
  else if (name==="faq") renderFaq();
  else if (name==="privacidad") renderPrivacy();
  else if (id) main.innerHTML=pageHeading("Viaje no disponible","Puedes encontrar otras salidas en el catálogo.")+'<div class="envoltura seccion">'+action("Ver viajes","#viajes")+'</div>';
  else renderHome();
  if (activeHash !== previousRoute && !options.keepScroll) {
    if (activeHash === "#contenido") main.focus();
    else if (name==="mapa") main.querySelector("#mapa-destinos")?.scrollIntoView({behavior:"instant"});
    else window.scrollTo({top:0,behavior:"instant"});
  }
  previousRoute=activeHash;
}

const guidedSteps = [
  {key:"name",prompt:"¿Cómo te llamas?", choices:[["","Omitir nombre"]]},
  {key:"category",prompt:"¿Qué tipo de viaje te gustaría?",choices:[...categoryOptions,["","Cualquier tipo"]]},
  {key:"day",prompt:"¿Qué días puedes viajar? Puedes elegir abajo o escribir una fecha.",choices:[["sabado","Sábado"],["domingo","Domingo"],["semana","Entre semana"],["","Cualquier día"]]},
  {key:"count",prompt:"¿Cuántas personas viajan?",choices:[[1,"1 persona"],[2,"2 personas"],[3,"3 personas"],[4,"4 personas"],[5,"5 personas"],[6,"6 personas"]]}
];

function freshChat() {
  return {name:"",filters:{},count:1,step:-1,trip:null,open:false,history:[]};
}
function chatMessage(text,own=false) {
  const log = document.createElement("p");
  log.className="mensaje" + (own ? " propio" : "");
  log.textContent=text;
  messages.append(log);
  chatSession.history.push({text,own});
  messages.scrollTop=messages.scrollHeight;
}
function chatButton(label,callback,style="claro") {
  const button = document.createElement("button");
  button.type="button";
  button.className="boton "+style;
  button.textContent=label;
  button.addEventListener("click",callback);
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
  if (!chatSession.history.length) {
    chatMessage("Hola. Cuéntame qué viaje buscas. Por ejemplo, «senderismo para dos, un sábado, hasta $1,200». También puedo hacerte unas preguntas.");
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
    chatLink("Consultar por WhatsApp",D.whatsApp({trip:chatSession.trip,filters:chatSession.filters,count:chatSession.count,name:chatSession.name}));
  });
  if (Object.keys(chatSession.filters).length) chatButton("Ver recomendaciones",openRecommendations);
}
function openRecommendations() {
  const data={...chatSession.filters,count:chatSession.count};
  if (chatSession.open) closeChat();
  go("recomendaciones",data);
}
function showAdvice() {
  const filters={...chatSession.filters};
  if (!filters.period&&!filters.date) filters.period="upcoming";
  const matches=D.filterTrips(trips,filters).filter(trip=>Atlas.matches(trip,filters.mapa));
  const tripCount=matches.length;
  const labels=filterSummary(filters,chatSession.count);
  const first=tripCount ? "Encontré " + tripCount + (tripCount===1 ? " salida." : " salidas.") : "Con esas preferencias no encontré una salida.";
  chatMessage(first + (labels.length ? "\n" + labels.join(" · ") : ""));
  const tags=D.tagsFor(filters,chatSession.count).filter(tag=>!tag.startsWith("origen"));
  if (tags.length) {
    const chosen = document.createElement("p");
    chosen.className = "chat-preferencias";
    chosen.textContent = "Preferencias: " + labels.join(" · ") + ".";
    chosen.dataset.etiquetas = tags.join(",");
    chatActions.replaceChildren(chosen);
  } else chatActions.replaceChildren();
  chatButton("Abrir mis recomendaciones",openRecommendations,"pino");
  chatLink("Consultar por WhatsApp",D.whatsApp({name:chatSession.name,filters,count:chatSession.count}));
  chatButton("Cambiar preferencias",startGuided);
}
function applyGuided(value,label) {
  const step=guidedSteps[chatSession.step];
  if (!step) return;
  chatMessage(label || "Sin preferencia",true);
  if (step.key === "name") chatSession.name=String(value).trim().replace(/^(?:me llamo|mi nombre es|soy)\s+/i,"").slice(0,40);
  else if (step.key === "day" && D.dateValid(String(value))) {
    delete chatSession.filters.day;
    delete chatSession.filters.period;
    chatSession.filters.date=value;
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
  for (const [value,label] of step.choices) chatButton(label,() => applyGuided(value,label));
}
function startGuided() {
  chatSession.step=chatSession.name?1:0;
  chatSession.trip=null;
  chatSession.filters={};
  chatSession.count=1;
  askGuided();
}
function answerTrip(trip) {
  const intro="El precio de " + trip.title + " es " + D.formatPrice(trip.price) + " MXN por persona.";
  const extras=trip.description.filter(line=>/incluye|transporte|seguro|coordinador|entrada/.test(D.standard(line))).filter(line=>line.length>14 && line.length<210).slice(0,3);
  chatMessage(intro + (extras.length ? "\n" + extras.join("\n") : " Revisa la ficha para consultar los detalles publicados."));
  chatActions.replaceChildren();
  chatLink("Consultar por WhatsApp",D.whatsApp({trip,count:chatSession.count,name:chatSession.name}));
  chatButton("Buscar otras salidas",startGuided);
}

function handleMessage(raw) {
  const clean=D.standard(raw);
  if (!clean) return;
  const active=guidedSteps[chatSession.step];
  const parsed=D.parseMessage(raw);
  if (active?.key==="day" && parsed.date) return applyGuided(parsed.date,raw);
  if (active?.key==="count" && /^\d{1,2}$/.test(clean)) return applyGuided(clean,raw);
  if (active) {
    const answer=active.choices.find(([,label])=>D.standard(label)===clean);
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
  const title = clean.length>3 && [...trips].sort((a,b)=>b.title.length-a.title.length)
    .find(t=>clean.includes(D.standard(t.title)) || D.standard(t.title).startsWith(clean));
  if (title) parsed.q=title.title;
  else {
    const place=Atlas.places.find(area=>new RegExp("\\b"+D.standard(area.name)+"\\b").test(clean));
    if (place) parsed.mapa=place.id;
  }
  if (Object.keys(parsed).length) {
    const {count, ...criteria} = parsed;
    if (criteria.q) delete chatSession.filters.mapa;
    if (criteria.mapa) delete chatSession.filters.q;
    if (count) chatSession.count=count;
    if (criteria.date) chatSession.filters=drop(chatSession.filters,"day","period");
    if (criteria.day || criteria.period) chatSession.filters=drop(chatSession.filters,"date");
    chatSession.filters={...chatSession.filters,...criteria};
    chatSession.trip=null;
    showAdvice();
    return;
  }
  if (chatSession.trip && /\b(precio|cuanto|incluye|costo|abordaje|sale|punto|horario)\b/.test(clean)) {
    if (/abordaje|sale|punto|horario/.test(clean)) {
      chatMessage("Consulta la ficha y confirma el punto y la hora con la agencia.");
      chatActions.replaceChildren();
      chatLink("Consultar por WhatsApp",D.whatsApp({trip:chatSession.trip,count:chatSession.count,name:chatSession.name}));
    } else answerTrip(chatSession.trip);
    return;
  }
  if (/\b(reserv|anticip|pag|aparta|cupo|lugares|disponib)/.test(clean)) chatMessage(questions[0][1] + " Los cupos se confirman con la agencia.");
  else if (/\b(mascota|ninos|niños|perro|edad)\b/.test(clean)) chatMessage(questions[3][1]);
  else if (/\b(cancel|reembol)/.test(clean)) chatMessage(questions[6][1]);
  else chatMessage("Puedo buscar por destino, fecha, tipo de viaje y presupuesto. Prueba «playa para dos el domingo».");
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
  document.querySelector("#plan-whatsapp").href=D.whatsApp({trip,count,name:chatSession.name});
}

document.addEventListener("click",event=>{
  const target=event.target.closest("a,button");
  if (!target) return;
  if (target.id==="menu-boton") {
    const open=document.querySelector("#menu").classList.toggle("abierto");
    target.setAttribute("aria-expanded",String(open));
  } else if (target.hasAttribute("data-chat")) {
    openChat(byId.get(target.dataset.trip));
  } else if (target.hasAttribute("data-cerrar-chat")) {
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
    document.querySelector("#imagen-viaje").src=startup.asset(target.dataset.photo);
    for(const button of document.querySelectorAll("[data-photo]")) button.setAttribute("aria-pressed",String(button===target));
  }
});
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
    if (before.view && form.id==="filtrar") params.view=before.view;
    if (before.count && form.dataset.page==="recomendaciones") params.count=before.count;
    go(form.dataset.page || "viajes",params);
  } else if (form.id==="chat-forma") {
    event.preventDefault();
    const field=document.querySelector("#chat-entrada");
    const message=field.value.trim();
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
  const keep=new Set(next.map(trip=>trip.id));
  const showing=route();
  trips.splice(0,trips.length,...next);
  byId.clear();
  for (const trip of trips) {byId.set(trip.id,trip); Atlas.destinations(trip);}
  categoryOptions=D.categories.filter(name=>trips.some(trip=>trip.category===name)).map(name=>[name,name]);
  if (atlasControl) {
    atlasControl.refresh(trips);
    const featured=main.querySelector(".destacadas");
    if (featured) featured.innerHTML=D.groupsFor(trips).slice(0,3).map(group=>card(group)).join("");
  } else if (!chatSession.open&&(!showing.id||!keep.has(showing.id)||showing.name==="salida")) {
    render({keepScroll:true});
  }
  renderFooter();
}
startup.load("catalogo-vivo.js?v=5")
  .then(()=>window.DTBCatalogoVivo.refresh(trips))
  .then(applyLiveCatalog)
  .catch(error=>console.warn("DaT Un Break: se conserva el catálogo local",error));
