"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");
const D = require("../dist/logica.js");

const dist = path.join(__dirname, "../dist");
const window = {DTB:D};
const context = vm.createContext({window});
for (const name of ["catalogo.js","destinos.js"]) {
  vm.runInContext(fs.readFileSync(path.join(dist,name),"utf8"),context,{filename:name});
}
const atlas = window.DTB_ATLAS;
const trips = window.DTB_CATALOGO;
const current = "2026-12-09";
const fixture = [
  {id:"a",title:"Escapada a Cuetzálan",category:"Pueblos mágicos",date:"2026-12-12",days:1,price:1200},
  {id:"b",title:"Escapada a Cuetzalan",category:"Pueblos mágicos",date:"2026-12-13",days:2,price:900},
  {id:"c",title:"Parque termal",category:"Balnearios",date:"2026-12-11",days:1,price:800},
  {id:"d",title:"Viaje vencido",category:"Pueblos mágicos",date:"2026-12-06",days:1,price:600}
];
const ids = items => items.map(item=>item.id);

test("Normaliza texto y valida fechas reales, incluido el cambio de día en México",()=>{
  assert.equal(D.standard(" ¡Éste, Cuetzálan! "),"este cuetzalan");
  assert.equal(D.dateValid("2024-02-29"),true);
  for(const invalid of ["2026-02-29","2026-04-31","2026-2-09","","2026-13-01"]) {
    assert.equal(D.dateValid(invalid),false,invalid);
  }
  assert.equal(D.shift("2026-12-31",1),"2027-01-01");
  assert.equal(D.today(new Date("2026-12-10T04:59:00Z")),"2026-12-09");
  assert.equal(D.today(new Date("2026-12-10T06:00:00Z")),"2026-12-10");
});

test("Combina filtros del catálogo, ordena por precio y respeta la fecha vigente",()=>{
  assert.deepEqual(ids(D.filterTrips(fixture,{q:"CUETZÁLAN pueblos",period:"weekend",sort:"price"},current)),["b","a"]);
  assert.deepEqual(ids(D.filterTrips(fixture,{category:"Pueblos mágicos",days:"2+",budget:900,month:"2026-12"},current)),["b"]);
  assert.deepEqual(ids(D.filterTrips(fixture,{date:"2026-12-11",day:"semana"},current)),["c"]);
  assert.deepEqual(ids(D.filterTrips(fixture,{period:"weekend"},"2026-12-13")),["b"]);
  assert.deepEqual(ids(D.filterTrips(fixture,{period:"upcoming"},current)),["c","a","b"]);
});

test("Agrupa fechas del mismo tour y acota el número de viajeros",()=>{
  assert.deepEqual(D.groupsFor(fixture).map(ids),[["a","b"],["c"],["d"]]);
  for (const [input,expected] of [[0,1],[-3,1],["3",3],["",1],["texto",1],[12,12],[100,12]]) {
    assert.equal(D.amount(input),expected);
  }
  assert.equal(D.formatPrice(3*1200),"$3,600");
});

test("Asistente: interpreta fecha, presupuesto y viajeros con prioridad de fecha exacta",()=>{
  assert.deepEqual(D.parseMessage("Pueblos mágicos para tres viajeros este sábado con máximo $1,200",current),
    {category:"Pueblos mágicos",day:"sabado",period:"weekend",count:3,budget:1200});
  assert.deepEqual(D.parseMessage("Para dos este fin de semana, 9 de enero, hasta mil, dos días",current),
    {count:2,budget:1000,date:"2027-01-09",days:"2+"});
  assert.deepEqual(D.parseMessage("31/02/2027",current),{});
  assert.deepEqual(D.tagsFor({date:"2027-01-09",budget:1200},3),
    ["fecha:2027-01-09","max-por-persona:1200","viajeros:3","origen:chat-web"]);
});

test("Mapa: ubicación conocida, etiqueta explícita, dos estados y destino sin ubicar",()=>{
  const known=trips.find(trip=>trip.id==="6a9886ade8caecfbe4d404f8");
  assert.ok(known);
  assert.equal(atlas.matches(known,"estado:Puebla"),true);
  assert.equal(atlas.matches(known,"cuetzalan"),true);
  assert.equal(atlas.matches(known,"estado:Veracruz"),false);
  const tagged={title:"Cuetzalan",map:{state:"Edomex",destination:"Parada de prueba"}};
  const place=atlas.destinations(tagged)[0];
  assert.equal(place.state,"Estado de México");
  assert.equal(place.name,"Parada de prueba");
  assert.equal(place.approximate,true);
  assert.equal(atlas.matches({title:"Amealco y Aculco"},"estado:Querétaro"),true);
  assert.equal(atlas.matches({title:"Amealco y Aculco"},"estado:Estado de México"),true);
  assert.equal(atlas.matches({title:"Viaje nuevo"},"sin-ubicacion"),true);
  assert.equal(atlas.states.length,32);
  assert.equal(atlas.statePoints.size,32);
});

test("Integridad de todas las salidas y sus imágenes locales",()=>{
  const seen=new Set();
  assert.ok(trips.length>0);
  for (const trip of trips) {
    assert.match(trip.id,/^[a-f0-9]{24}$/);
    assert.equal(seen.has(trip.id),false,trip.id);
    seen.add(trip.id);
    assert.ok(trip.title.trim(),trip.id);
    assert.ok(D.dateValid(trip.date),trip.title);
    assert.ok(Number.isInteger(trip.days)&&trip.days>0,trip.title);
    assert.ok(Number.isFinite(trip.price)&&trip.price>=0,trip.title);
    for(const image of [trip.image,...(trip.gallery||[])].filter(Boolean)) {
      if (/^https:\/\//.test(image)) continue;
      assert.ok(fs.statSync(path.join(dist,image)).size>0,image);
    }
  }
});

test("Las dos entradas contienen el mismo HTML y las rutas de sus scripts y estilos existen",()=>{
  const html=fs.readFileSync(path.join(dist,"index.html"),"utf8");
  const root=fs.readFileSync(path.join(dist,"../index.html"),"utf8");
  const refs=/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/g;
  const publicRefs=Array.from(root.matchAll(refs),match=>match[1]);
  assert.ok(publicRefs.length>0);
  for (const url of publicRefs.filter(url=>!url.startsWith("https:"))) {
    assert.ok(fs.statSync(path.join(dist,"..",url.split("?")[0])).size>0,url);
  }
  const relativeRoot=root.replace(/(<(?:script|link)\b[^>]*?\s(?:src|href)=")dist\//g,"$1");
  assert.equal(relativeRoot.replace(/\r\n/g,"\n"),html.replace(/\r\n/g,"\n"));
});
