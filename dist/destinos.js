"use strict";

// Las coincidencias usan el nombre del viaje y no la etiqueta de zona del catálogo.
window.DTB_ATLAS = (() => {
  const rows = [
    ["huasteca", "Huasteca Potosina", "San Luis Potosí", -99.17, 21.89, /huasteca potosina/],
    ["real", "Real de Catorce", "San Luis Potosí", -100.89, 23.69, /real de catorce/],
    ["tolantongo", "Tolantongo", "Hidalgo", -98.99, 20.65, /tolantongo/],
    ["chico", "Mineral del Chico", "Hidalgo", -98.73, 20.22, /mineral del chico/],
    ["hidalgo", "Corredor de la Montaña", "Hidalgo", -98.55, 20.24, /prismas basalticos/],
    ["chachalacas", "Chachalacas", "Veracruz", -96.32, 19.42, /chachalacas/],
    ["veracruz", "Costa de Veracruz", "Veracruz", -96.14, 19.16, /carnaval de veracruz|isla de enmedio|villa rica/],
    ["tuxpan", "Tuxpan", "Veracruz", -97.40, 20.95, /tuxpan/],
    ["catemaco", "Catemaco", "Veracruz", -95.11, 18.42, /catemaco/],
    ["orizaba", "Orizaba", "Veracruz", -97.10, 18.87, /orizaba/],
    ["totonacapan", "Totonacapan", "Veracruz", -97.37, 20.45, /tecolutla|zozocolco|filobobos/],
    ["cuetzalan", "Cuetzalan", "Puebla", -97.52, 20.02, /cuetzalan/],
    ["zacatlan", "Zacatlán", "Puebla", -97.97, 19.94, /zacatlan/],
    ["pahuatlan", "Pahuatlán", "Puebla", -98.15, 20.28, /pahuatlan|xicotepec/],
    ["tlaxcala", "Val’Quirico", "Tlaxcala", -98.32, 19.18, /val quirico/],
    ["nevado", "Nevado de Toluca", "Estado de México", -99.76, 19.11, /tuneles del nevado|nevado valle/],
    ["valle", "Valle de Bravo", "Estado de México", -100.13, 19.19, /valle de bravo/],
    ["villa", "Villa del Carbón", "Estado de México", -99.46, 19.73, /villa del carbon/],
    ["morelos", "Tepoztlán", "Morelos", -99.10, 18.88, /tepoztlan/],
    ["taxco", "Taxco y alrededores", "Guerrero", -99.60, 18.55, /taxco|mil cascadas/],
    ["acapulco", "Acapulco", "Guerrero", -99.90, 16.85, /acapulco/],
    ["ixtapa", "Ixtapa y Costa Grande", "Guerrero", -101.58, 17.65, /ixtapa|papanoa/],
    ["pacífico", "Puerto Escondido", "Oaxaca", -97.08, 15.86, /puerto escondido/],
    ["chiapas", "Chiapas", "Chiapas", -93.74, 16.95, /arco del tiempo|chiapas 3 dias/],
    ["marietas", "Islas Marietas", "Nayarit", -105.52, 20.70, /islas marietas/],
    ["tequila", "Tequila", "Jalisco", -103.84, 20.88, /sayulita y tequila/],
    ["michoacan", "Angangueo", "Michoacán", -100.38, 19.64, /angangueo/],
    ["paricutin", "Paricutín", "Michoacán", -102.25, 19.49, /paricutin/],
    ["sanmiguel", "San Miguel de Allende", "Guanajuato", -100.74, 20.91, /san miguel de allende/],
    ["guanajuato", "Guanajuato", "Guanajuato", -101.26, 21.02, /guanajuato city tour/],
    ["sierragorda", "Sierra Gorda", "Querétaro", -99.47, 21.22, /sierra gorda/],
    ["bernal", "Bernal y el semidesierto", "Querétaro", -99.94, 20.74, /ruta del vino y el queso|tzibanza|san joaquin/],
    ["huimilpan", "Huimilpan", "Querétaro", -100.29, 20.29, /huimilpan/],
    ["chignahuapan", "Chignahuapan", "Puebla", -98.03, 19.84, /chignahuapan/],
    ["atlixco", "Atlixco", "Puebla", -98.43, 18.91, /villa iluminada|atlixco/],
    ["tlaxco", "Tlaxco", "Tlaxcala", -98.12, 19.61, /minas de tiza.*tlaxco/],
    ["lasestacas", "Las Estacas", "Morelos", -99.12, 18.73, /las estacas/],
    ["elgeiser", "Tecozautla", "Hidalgo", -99.64, 20.53, /el geiser/],
    ["xajha", "Zimapán", "Hidalgo", -99.38, 20.73, /xajha/],
    ["acaxochitlan", "Acaxochitlán", "Hidalgo", -98.20, 20.16, /cascadas dos mundos/],
    ["tlatlauquitepec", "Tlatlauquitepec", "Puebla", -97.50, 19.85, /presa soledad/],
    ["huauchinango", "Huauchinango", "Puebla", -98.05, 20.17, /zempoaltepeltl|huachinango|huauchinango/],
    ["huehuetla", "Huehuetla", "Puebla", -97.63, 20.10, /cascada el aguacate/],
    ["iztapopo", "Parque Izta-Popo", "Estado de México", -98.65, 19.09, /nexcolango|nexpayantla|amipulco/],
    ["jalcomulco", "Jalcomulco", "Veracruz", -96.76, 19.33, /jalcomulco/],
    ["xico", "Xico", "Veracruz", -97.01, 19.42, /xico y coatepec/],
    ["coatepec", "Coatepec", "Veracruz", -96.96, 19.45, /xico y coatepec/],
    ["atoyac", "Atoyac", "Veracruz", -96.77, 18.92, /^atoyac$/],
    ["coscomatepec", "Coscomatepec", "Veracruz", -97.05, 19.08, /coscomatepec/],
    ["naolinco", "Naolinco", "Veracruz", -96.87, 19.65, /\bnaolinco\b/],
    ["zongolica", "Sierra de Zongolica", "Veracruz", -97.00, 18.67, /sotano (?:de )?popocatl/],
    ["colon", "Colón", "Querétaro", -100.05, 20.78, /los pilones/],
    ["penamiller", "Peñamiller", "Querétaro", -99.81, 21.05, /los panales/],
    ["amealco", "Amealco", "Querétaro", -100.15, 20.19, /amealco/],
    ["aculco", "Aculco", "Estado de México", -99.83, 20.09, /amealco y aculco/],
    ["sayulita", "Sayulita", "Nayarit", -105.44, 20.87, /sayulita/],
    ["chacahua", "Lagunas de Chacahua", "Oaxaca", -97.68, 15.97, /chacahua/],
    ["zitacuaro", "Zitácuaro", "Michoacán", -100.36, 19.44, /zitacuaro/],
    ["azufres", "Los Azufres", "Michoacán", -100.65, 19.79, /los azufres/],
    ["tlalpujahua", "Tlalpujahua", "Michoacán", -100.17, 19.81, /feria de la esfera|ruta de la esfera/],
    ["irapuato", "Ruta de la Fresa y Corralejo", "Guanajuato", -101.42, 20.60, /ruta de la fresa/],
  ];
  const places = rows.map(([id,name,state,lon,lat,pattern])=>({id,name,state,lon,lat,pattern}));
  const states = ["Aguascalientes","Baja California","Baja California Sur","Campeche","Chiapas","Chihuahua","Ciudad de México","Coahuila","Colima","Durango","Estado de México","Guanajuato","Guerrero","Hidalgo","Jalisco","Michoacán","Morelos","Nayarit","Nuevo León","Oaxaca","Puebla","Querétaro","Quintana Roo","San Luis Potosí","Sinaloa","Sonora","Tabasco","Tamaulipas","Tlaxcala","Veracruz","Yucatán","Zacatecas"];
  const anchors = [
    [-102.30,21.88],[-115.32,30.86],[-112.15,26.27],[-90.39,19.15],[-92.72,16.65],[-106.17,28.68],[-99.13,19.43],[-102.22,27.34],[-103.73,19.24],[-104.64,24.03],[-101.26,21.02],[-99.67,17.55],[-98.76,20.13],[-103.35,20.67],[-99.66,19.29],[-101.19,19.70],[-99.13,18.82],[-104.89,21.51],[-100.31,25.67],[-96.72,17.06],[-98.20,19.04],[-100.39,20.59],[-88.10,19.58],[-100.98,22.15],[-107.39,24.81],[-110.96,29.08],[-92.92,17.99],[-98.85,23.74],[-98.24,19.32],[-96.91,19.54],[-89.62,20.97],[-102.58,22.77]
  ];
  const statePoints=new Map(states.map((state,index)=>[state,{lon:anchors[index][0],lat:anchors[index][1]}]));
  const verifiedStates=new Map([["6a28726321686d3e8dcd14ab","Morelos"]]);
  const byId = new Map(places.map(place => [place.id,place]));
  const standard = text=>window.DTB.standard(text);
  const stateByName=new Map(states.map(state=>[standard(state),state]));
  const aliases=new Map([
    ["edo mex","Estado de México"],["edomex","Estado de México"],["edo de mexico","Estado de México"],
    ["estado mexico","Estado de México"],["estado mex","Estado de México"],["edo mexico","Estado de México"],
    ["cdmx","Ciudad de México"],["cd de mexico","Ciudad de México"],["distrito federal","Ciudad de México"],["df","Ciudad de México"],["d f","Ciudad de México"],
    ["veracruz de ignacio de la llave","Veracruz"],["michoacan de ocampo","Michoacán"],["coahuila de zaragoza","Coahuila"]
  ]);
  const sourceAliases=new Map([["mexico","Estado de México"],["toluca","Estado de México"],["morelia","Michoacán"]]);
  const stateFor=value=>{
    const key=standard(value);
    return stateByName.get(key)||aliases.get(key)||sourceAliases.get(key);
  };
  const cleanLabel=value=>String(value ?? "").replace(/[\u115f\u1160\u200b-\u200d\ufeff]/g,"").replace(/\s+/g," ").trim();
  const normalizeZone=value=>stateFor(value)||cleanLabel(value);
  function normalizeOrigins(values) {
    return [...new Set(values.map(value=>{
      const key=standard(value);
      if (key==="lopez portillo"||key==="lpez portillo") return "López Portillo";
      return aliases.get(key)||stateByName.get(key)||cleanLabel(value);
    }).filter(Boolean))];
  }

  function importPlace(state, name) {
    const known=places.find(place=>place.state===state && standard(place.name)===standard(name));
    if (known) return known;
    const id="referencia:"+state+":"+(name||state);
    if (!byId.has(id)) byId.set(id,{id,name:name||"Destino por confirmar",state,...statePoints.get(state),approximate:true});
    return byId.get(id);
  }
  function destinations(trip) {
    const tagged=stateFor(trip.map?.state);
    const name=cleanLabel(trip.map?.destination).slice(0,90);
    const found=places.filter(place => place.pattern.test(standard(trip.title)));
    if (tagged && name) {
      const same=found.find(place=>place.state===tagged&&(standard(name)===standard(place.name)||standard(name).includes(standard(place.name))));
      return [same||importPlace(tagged,name)];
    }
    if (found.length) return found;
    const state=tagged || verifiedStates.get(trip.id) || stateFor(trip.zone);
    return state ? [importPlace(state,name)] : [];
  }
  function canonicalKey(key) {
    if (key?.startsWith("estado:")) {
      const state=stateFor(key.slice(7));
      return state ? "estado:"+state : undefined;
    }
    return key==="sin-ubicacion"||byId.has(key) ? key : undefined;
  }
  const title = key => key?.startsWith("estado:") ? stateFor(key.slice(7)) : key==="sin-ubicacion" ? "Por ubicar" : byId.get(key)?.name;
  function matches(trip,key) {
    if (!key) return true;
    const found = destinations(trip);
    if (key==="sin-ubicacion") return !found.length;
    return key.startsWith("estado:") ? found.some(place => place.state === stateFor(key.slice(7))) : found.some(place => place.id === key);
  }

  function placeNames(trips) {
    const names=new Map(places.map(place=>[standard(place.name),place.id]));
    for (const trip of trips) {
      if (!trip.map?.destination) continue;
      for (const place of destinations(trip)) names.set(standard(place.name),place.id);
    }
    for (const [name,state] of [...stateByName,...aliases]) names.set(name,"estado:"+state);
    return names;
  }

  function findPlaces(text,trips,{whole=false}={}) {
    const query=standard(text), names=placeNames(trips);
    if (names.has(query)) return [names.get(query)];
    if (whole||!query) return [];
    let remaining=" "+query+" ";
    const found=new Set();
    for (const [name,key] of [...names].sort(([a],[b])=>b.length-a.length)) {
      const word=" "+name+" ";
      if (!remaining.includes(word)) continue;
      found.add(key);
      remaining=remaining.replace(word," ");
    }
    // Una localidad mencionada junto a su estado identifica la selección más específica.
    const parents=new Set([...found].map(key=>byId.get(key)?.state).filter(Boolean).map(state=>"estado:"+state));
    return [...found].filter(key=>query.includes(" o ")||!parents.has(key));
  }

  function oneEdit(a,b) {
    if (a===b||Math.abs(a.length-b.length)>1) return false;
    const i=[...a].findIndex((char,index)=>char!==b[index]);
    if (i<0) return b.length===a.length+1;
    if (a.length===b.length) {
      return a.slice(i+1)===b.slice(i+1)
        || (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
    }
    return a.length>b.length ? a.slice(i+1)===b.slice(i) : a.slice(i)===b.slice(i+1);
  }
  function suggestPlace(text,trips) {
    const words=standard(text).split(" ").filter(word=>/^[a-z]{5,}$/.test(word));
    const names=placeNames(trips), candidates=new Set();
    for (const word of words) {
      if (names.has(word)) continue;
      for (const [name,key] of names) {
        if (!name.includes(" ")&&oneEdit(word,name)) candidates.add(key);
      }
    }
    return candidates.size===1 ? [...candidates][0] : undefined;
  }
  return {places, states, byId, statePoints, destinations, title, matches, canonicalKey, normalizeZone, normalizeOrigins, findPlaces, suggestPlace};
})();
