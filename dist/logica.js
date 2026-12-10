"use strict";

(function (root) {
  const currency = new Intl.NumberFormat("es-MX", {
    currency: "MXN", style: "currency", maximumFractionDigits: 0
  });
  const short = new Intl.DateTimeFormat("es-MX", {
    day: "numeric", month: "short", timeZone: "UTC"
  });
  const full = new Intl.DateTimeFormat("es-MX", {
    weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC"
  });
  const month = new Intl.DateTimeFormat("es-MX", {month: "long", year: "numeric", timeZone: "UTC"});
  const localToday = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Mexico_City"
  });
  const standard = (text) => String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const dateFrom = (iso) => new Date(iso + "T12:00:00Z");
  const dayOf = (iso) => dateFrom(iso).getUTCDay();
  const shift = (iso, amount) => {
    const date = dateFrom(iso);
    date.setUTCDate(date.getUTCDate() + amount);
    return date.toISOString().slice(0, 10);
  };
  const today = (now = new Date()) => {
    const parts = Object.fromEntries(localToday.formatToParts(now).map(({type,value}) => [type,value]));
    return parts.year + "-" + parts.month + "-" + parts.day;
  };
  const tripDays = (days) => days === 1 ? "1 día" : days + " días";
  const dateText = (iso, mode = "full") => (mode === "short" ? short : full).format(dateFrom(iso));
  const monthText = (isoMonth) => month.format(dateFrom(isoMonth + "-01"));
  const dateValid = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso)
    && !Number.isNaN(dateFrom(iso).getTime()) && dateFrom(iso).toISOString().slice(0,10) === iso;
  const formatPrice = (value) => currency.format(value);
  const categories = ["Senderismo","Pueblos mágicos","Balnearios","Playas","Aventura","Hospedaje temático"];
  const months = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];

  function weekendBounds(current) {
    const weekday = dayOf(current);
    const first = shift(current, weekday === 0 ? -1 : 6 - weekday);
    return [first, shift(first, 1)];
  }

  function filterTrips(trips, filters = {}, current = today()) {
    const [saturday,sunday] = weekendBounds(current);
    const query = standard(filters.q);
    const origin = standard(filters.origin);
    return trips.filter((t) => {
      const weekday = dayOf(t.date);
      const words = standard([t.title,t.category].join(" "));
      return (!query || query.split(" ").every(word => words.includes(word)))
        && (!filters.category || t.category === filters.category)
        && (!origin || t.origins?.some(place=>standard(place)===origin))
        && (!filters.days || t.days === Number(filters.days) || filters.days === "2+" && t.days >= 2)
        && (!filters.budget || t.price <= Number(filters.budget))
        && (!filters.date || t.date === filters.date)
        && (!filters.month || t.date.startsWith(filters.month))
        && (filters.period !== "upcoming" || t.date >= current)
        && (filters.period !== "weekend" || t.date >= current && t.date >= saturday && t.date <= sunday)
        && (filters.day !== "viernes" || weekday === 5)
        && (filters.day !== "sabado" || weekday === 6)
        && (filters.day !== "domingo" || weekday === 0)
        && (filters.day !== "semana" || weekday > 0 && weekday < 6);
    }).sort((a,b) => (filters.sort === "price" ? a.price - b.price : 0) || a.date.localeCompare(b.date) || a.price - b.price);
  }

  function groupsFor(trips) {
    const groups = new Map();
    for (const trip of trips) {
      const key = standard(trip.title);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(trip);
    }
    return Array.from(groups.values());
  }

  function amount(value) {
    return Math.min(12, Math.max(1, Number.parseInt(value,10) || 1));
  }

  function tagsFor(filters, count = 0) {
    return [
      filters.category && "tipo:" + standard(filters.category).replace(/ /g,"-"),
      filters.mapa && "destino:" + filters.mapa,
      filters.date && "fecha:" + filters.date,
      filters.month && "mes:" + filters.month,
      filters.day && "dia:" + filters.day,
      filters.period === "weekend" && "periodo:fin-de-semana",
      filters.budget && "max-por-persona:" + filters.budget,
      count && "viajeros:" + count,
      "origen:chat-web"
    ].filter(Boolean);
  }

  function parseMessage(message, current = today()) {
    const clean = standard(message);
    const extracted = {};
    const choices = [
      [/sender|montana|volcan|trek|cascadas deg/,categories[0]],
      [/pueblo|cultura|cultural|tradicion|city tour/,categories[1]],
      [/balneario|termales|spa|aguas termales|relajar/,categories[2]],
      [/playa|mar y|costa|arena/,categories[3]],
      [/aventura|rapidos|adrenalina/,categories[4]],
      [/hospedaje tematico/,categories[5]]
    ];
    const type = choices.find(([pattern]) => pattern.test(clean));
    if (type) extracted.category = type[1];
    if (/\bviernes\b/.test(clean)) extracted.day = "viernes";
    if (/\b(sabado|sabados)\b/.test(clean)) extracted.day = "sabado";
    if (/\b(domingo|domingos)\b/.test(clean)) extracted.day = "domingo";
    if (/entre semana|lunes a viernes/.test(clean)) extracted.day = "semana";
    if (/este fin|fin de semana|este sabado|este domingo/.test(clean)) extracted.period = "weekend";
    const travel = clean.match(/\b(\d{1,2}|una|uno|dos|tres|cuatro|cinco|seis) (personas?|viajer[oa]s?|adultos?|integrantes?)\b/)
      || clean.match(/\b(?:para|somos|vamos|grupo de) (\d{1,2}|una|uno|dos|tres|cuatro|cinco|seis)\b/);
    const numbers = {una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6};
    if (travel) extracted.count = amount(numbers[travel[1]] || travel[1]);
    const price = String(message).match(/(?:\$\s*|(?:hasta|menos de|m[aá]ximo|presupuesto(?: de)?)\s*\$?\s*)(\d{1,6}(?:[,. ]\d{3})?)(\s*mil)?/i);
    if (price) extracted.budget = Number(price[1].replace(/\D/g,"")) * (price[2] ? 1000 : 1);
    else if (/(?:hasta |menos de |maximo )mil\b/.test(clean)) extracted.budget = 1000;
    const matchDate = String(message).match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{4})?)\b/);
    if (matchDate) {
      const bits = matchDate[1].split("/");
      const year = bits[2] || current.slice(0,4);
      const iso = bits.length === 1 ? bits[0] : year + "-" + bits[1].padStart(2,"0") + "-" + bits[0].padStart(2,"0");
      if (dateValid(iso)) extracted.date = iso;
    }
    if (!extracted.date) {
      const written=clean.match(new RegExp("\\b(\\d{1,2}) de (" + months.join("|") + ")(?: de (\\d{4}))?\\b"));
      if (written) {
        const suffix="-"+String(months.indexOf(written[2])+1).padStart(2,"0")+"-"+written[1].padStart(2,"0");
        const year=Number(written[3]||current.slice(0,4));
        const iso=(!written[3]&&year+suffix<current ? year+1 : year)+suffix;
        if (dateValid(iso)) extracted.date=iso;
      }
    }
    if (!extracted.date) {
      const relative=clean.match(/\b(pasado manana|manana|hoy)\b/);
      if (relative) extracted.date=shift(current,{"pasado manana":2,manana:1,hoy:0}[relative[1]]);
      const writtenMonth=clean.match(new RegExp("\\b(" + months.join("|") + ")(?: de (\\d{4}))?\\b"));
      if (!extracted.date&&writtenMonth) {
        const month=String(months.indexOf(writtenMonth[1])+1).padStart(2,"0");
        const year=Number(writtenMonth[2]||current.slice(0,4));
        extracted.month=(writtenMonth[2]||month>=current.slice(5,7)?year:year+1)+"-"+month;
      }
    }
    if (extracted.date) { delete extracted.day; delete extracted.period; }
    if (/\b(un dia|1 dia|ida y vuelta)\b/.test(clean)) extracted.days = "1";
    if (/\b(dos dias|2 dias|varios dias)\b/.test(clean)) extracted.days = "2+";
    return extracted;
  }

  function whatsApp() {
    return "https://wa.link/2dsys9";
  }

  const api={standard,today,tripDays,dateText,monthText,formatPrice,categories,filterTrips,groupsFor,amount,tagsFor,parseMessage,whatsApp,dateFrom,dayOf,shift,dateValid};
  if (typeof module !== "undefined") module.exports=api;
  else root.DTB=api;
})(globalThis);
