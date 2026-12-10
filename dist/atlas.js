"use strict";

window.DTBAtlas = (() => {
  const A=window.DTB_ATLAS, D=window.DTB;
  const safe=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  const shortStates={"Estado de México":"Edomex","San Luis Potosí":"SLP","Ciudad de México":"CDMX","Michoacán":"Michoacán","Querétaro":"Qro.","Guanajuato":"Gto."};
  const controls=[
    ["in","Acercar","M12 5v14M5 12h14"],
    ["out","Alejar","M5 12h14"],
    ["reset","Restablecer vista","M5 9a7.5 7.5 0 1 1 .8 7.8M5 4v5h5"]
  ];
  const symbol=d=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const arrow=symbol("M6 12h12m-5-5 5 5-5 5");
  const countText=(count,word)=>`${count} ${word}${count===1?"":"s"}`;
  const totals=trips=>`${countText(D.groupsFor(trips).length,"tour")} · ${countText(trips.length,"salida")}`;

  function markup() {
    return `<section class="atlas envoltura" id="mapa-destinos" aria-label="Mapa interactivo de destinos">
      <div class="atlas-escena"><div class="atlas-visual" data-relieve>
        <img class="atlas-fallback" src="${safe(window.DTBInicio.asset("assets/relieve/vista.webp"))}" alt="Vista del relieve de México">
        <div class="atlas-pines" data-pins></div>
        <div class="atlas-titulo"><span data-atlas-title>Mapa de destinos</span><small data-atlas-sum></small></div>
        <div class="atlas-vistas" aria-label="Perspectiva del mapa" hidden><button type="button" data-view="relief" aria-pressed="true">Relieve</button><button type="button" data-view="flat" aria-pressed="false">Desde arriba</button></div>
        <div class="atlas-controles" aria-label="Controles del mapa" hidden>${controls.map(([command,label,d])=>`<button type="button" data-view="${command}" aria-label="${label}" title="${label}">${symbol(d)}</button>`).join("")}</div>
        <div class="atlas-hover" data-atlas-hover aria-hidden="true" hidden></div>
        <div class="atlas-pie-mapa"><span data-map-instruction></span><a href="${safe(window.DTBInicio.asset("assets/relieve/Fuentes.txt"))}" target="_blank" rel="noopener">Fuentes del mapa</a></div>
      </div></div>
      <aside class="atlas-panel" aria-label="Explorar destinos">
        <div class="atlas-ruta" data-atlas-ruta hidden></div>
        <div class="atlas-busqueda"><label for="atlas-estado">Explora por estado</label><select id="atlas-estado"><option value="">Todo México</option></select></div>
        <div class="atlas-seleccion" data-place></div>
      </aside>
    </section>`;
  }

  function index(trips) {
    const scheduled=D.filterTrips(trips,{period:"upcoming"});
    const byPlace=new Map(), byState=new Map(), unknown=[];
    for (const trip of scheduled) {
      const places=A.destinations(trip);
      if (!places.length) unknown.push(trip);
      for (const place of places) {
        if (!byPlace.has(place.id)) byPlace.set(place.id,{...place,trips:[]});
        byPlace.get(place.id).trips.push(trip);
        if (!byState.has(place.state)) byState.set(place.state,{trips:new Set(),places:new Set()});
        const state=byState.get(place.state);
        state.trips.add(trip);
        state.places.add(byPlace.get(place.id));
      }
    }
    for (const item of byState.values()) {
      item.trips=[...item.trips];
      item.places=[...item.places].sort((a,b)=>a.name.localeCompare(b.name,"es-MX"));
    }
    return {scheduled,byPlace,byState,unknown};
  }

  function mount(root,trips,link,initialSelection,compareControls) {
    if (!root) return;
    const view=root.querySelector("[data-relieve]"), pane=root.querySelector("[data-place]");
    const route=root.querySelector("[data-atlas-ruta]"), stateSelect=root.querySelector("#atlas-estado");
    const title=root.querySelector("[data-atlas-title]"), sum=root.querySelector("[data-atlas-sum]");
    const instruction=root.querySelector("[data-map-instruction]"), hint=root.querySelector("[data-atlas-hover]");
    let data=index(trips), state="", placeId="", tourKey="", departureId="", model=null, disposed=false;
    function option(value,label,selected) { return `<option value="${safe(value)}"${value===selected?" selected":""}>${safe(label)}</option>`; }
    const tourId=trip=>D.standard(trip.title);
    const browse=(key="")=>link("viajes",{mapa:key,period:"upcoming"});
    const details=trip=>link("salida/"+trip.id);
    function dateLine(trip) {return `${D.dateText(trip.date,"short")} · ${D.tripDays(trip.days)}`;}
    function photo(trip) {
      const asset=window.DTBInicio.asset;
      const alternate=trip.fallbackImage&&trip.fallbackImage!==trip.image ? ` data-foto-alterna="${safe(asset(trip.fallbackImage))}"` : "";
      return `<a href="${safe(details(trip))}" class="atlas-imagen" aria-label="Ver ficha de ${safe(trip.title)}"><img src="${safe(asset(trip.image))}"${alternate} alt="" loading="lazy" decoding="async"></a>`;
    }
    function cta(url,label) {return `<a class="boton pino atlas-enlace" href="${safe(url)}">${safe(label)} ${arrow}</a>`;}
    function featured() {
      const trip=data.byPlace.get("huasteca")?.trips[0] || data.scheduled[0];
      if (!trip) return '<div class="atlas-vacio"><h2>Próximos viajes</h2><p>Por ahora no hay salidas programadas.</p></div>';
      const place=A.destinations(trip)[0];
      return `${photo(trip)}<div class="atlas-datos"><span class="atlas-estado">${safe(place?.state||trip.category)}</span><h2>${safe(trip.title)}</h2>
        <div class="atlas-salida"><span>${safe(dateLine(trip))}</span><strong>${safe(D.formatPrice(trip.price))} MXN por persona</strong></div>
        ${place?`<button type="button" class="boton pino atlas-enlace" data-atlas-place="${safe(place.id)}">Explorar destino ${arrow}</button>`:cta(details(trip),"Ver ficha del tour")}
        <a class="atlas-link-estado" href="${safe(browse())}">Ver ${countText(data.scheduled.length,"salida")} del catálogo</a>
        ${data.unknown.length?`<a class="atlas-link-estado" href="${safe(browse("sin-ubicacion"))}">${countText(data.unknown.length,"salida")} por ubicar</a>`:""}</div>`;
    }
    function statePanel() {
      const region=data.byState.get(state);
      if (!region) return `<div class="atlas-vacio"><h2>${safe(state)}</h2><p>No hay salidas programadas en este estado.</p>${cta(browse(),"Ver todos los tours")}</div>`;
      return `<div class="atlas-region"><h2>${safe(state)}</h2><p>${safe(totals(region.trips))}</p>
        <div class="atlas-localidades" aria-label="Destinos en ${safe(state)}">${region.places.map(place=>`<button type="button" data-atlas-place="${safe(place.id)}" class="atlas-localidad"><span><strong>${safe(place.name)}</strong><small>${safe(totals(place.trips))}${place.approximate?" · Zona aproximada":""}</small></span>${arrow}</button>`).join("")}</div>
        ${cta(browse("estado:"+state),"Ver todos los tours de este estado")}</div>`;
    }
    function townPanel(place) {
      const groups=D.groupsFor(place.trips);
      const group=groups.find(item=>tourId(item[0])===tourKey)||groups[0];
      const trip=group.find(item=>item.id===departureId)||group[0];
      tourKey=tourId(trip); departureId=trip.id;
      const dateOptions=group.map(item=>option(item.id,`${D.dateText(item.date,"short")} · ${D.formatPrice(item.price)}`,trip.id)).join("");
      return `<div class="atlas-region atlas-detalle-tour"><span class="atlas-estado">${safe(place.state)}${place.approximate?" · Zona aproximada":""}</span><h2>${safe(place.name)}</h2><p>${safe(totals(place.trips))}</p>
        ${groups.length>1?`<div class="atlas-busqueda"><label for="atlas-tour">Tour</label><select id="atlas-tour">${groups.map(item=>option(tourId(item[0]),`${item[0].title} (${item.length})`,tourKey)).join("")}</select></div>`:""}
        <article class="atlas-tour">${photo(trip)}<div class="atlas-datos"><span class="atlas-estado">${safe(trip.category)}</span><h3>${safe(trip.title)}</h3>
          ${group.length>1?`<div class="atlas-busqueda"><label for="atlas-fecha">Fecha de salida</label><select id="atlas-fecha">${dateOptions}</select></div>`:""}
          <div class="atlas-salida"><span>${safe(dateLine(trip))}</span><strong>${safe(D.formatPrice(trip.price))} MXN por persona</strong></div>
          ${cta(details(trip),"Ver ficha del tour")}
          ${compareControls?.(trip)||""}</div></article></div>`;
    }
    function stateMarker(name) {
      const trips=data.byState.get(name).trips;
      return {id:"estado:"+name,name:`${name}, ${countText(trips.length,"salida")}`,short:shortStates[name]||name,badge:trips.length,kind:"state",...A.statePoints.get(name)};
    }
    function render(keepFocus=false) {
      const keptId=keepFocus?document.activeElement?.id:"";
      const place=data.byPlace.get(placeId);
      route.hidden=!state;
      route.innerHTML=state?`<button type="button" data-atlas-back="country">México</button><span>›</span>${place?`<button type="button" data-atlas-back="state">${safe(state)}</button><span>›</span><strong>${safe(place.name)}</strong>`:`<strong>${safe(state)}</strong>`}`:"";
      title.textContent=place?.name||state||"Mapa de destinos";
      sum.textContent=place ? totals(place.trips) : state ? totals(data.byState.get(state)?.trips||[]) : `${countText(data.scheduled.length,"salida")} ${data.scheduled.length===1?"programada":"programadas"}`;
      pane.dataset.level=place?"place":state?"state":"country";
      root.dataset.level=pane.dataset.level;
      pane.innerHTML=place?townPanel(place):state?statePanel():featured();
      if (keptId) pane.querySelector(`#${keptId}`)?.focus({preventScroll:true});
      const thisState=data.byState.get(state);
      const points=place?[{...place,badge:D.groupsFor(place.trips).length,kind:"town"}]:state?(thisState?.places||[]).map(item=>({...item,badge:D.groupsFor(item.trips).length,kind:"town"})):Array.from(data.byState.keys()).map(stateMarker);
      model?.setMarkers(points,place?.id);
      model?.setStates([...data.byState.keys()],state);
      model?.connection(place&&!place.approximate?place:null);
      instruction.textContent=model?place?"Elige un tour y una fecha":state?"Toca un destino · Arrastra para girar":"Toca un estado · Arrastra para girar":"Explora por estado";
    }
    function rebuildStateList() {
      stateSelect.replaceChildren(new Option("Todo México","",false,!state));
      for (const name of A.states) {
        const count=data.byState.get(name)?.trips.length||0;
        stateSelect.add(new Option(count?`${name} · ${countText(count,"salida")}`:name,name,false,name===state));
      }
    }
    function panelOnMobile() {
      if (!matchMedia("(max-width: 760px)").matches) return;
      root.querySelector(".atlas-panel").scrollIntoView({block:"nearest",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }
    function selectState(name,fromMap=false) {
      initialSelection=undefined;
      state=name; placeId=""; tourKey=""; departureId=""; stateSelect.value=name;
      hint.hidden=true;
      render();
      model?.focus(name?A.statePoints.get(name):null,name?2.45:1);
      if (fromMap) panelOnMobile();
    }
    function selectPlace(id,fromMap=false) {
      const chosen=data.byPlace.get(id);
      if (!chosen) return;
      initialSelection=undefined;
      placeId=id; state=chosen.state; tourKey=""; departureId=""; stateSelect.value=state;
      hint.hidden=true;
      render();
      model?.focus(chosen,chosen.approximate?3:5.1);
      if (fromMap) panelOnMobile();
    }
    function refresh(source) {
      data=index(source);
      if (placeId&&!data.byPlace.has(placeId)) {placeId=""; tourKey=""; departureId="";}
      rebuildStateList();
      const initial=A.canonicalKey(initialSelection);
      if (initial?.startsWith("estado:")) return selectState(A.title(initial));
      if (data.byPlace.has(initial)) return selectPlace(initial);
      render();
    }
    root.addEventListener("click",event=>{
      const button=event.target.closest("button");
      if (!button) return;
      if (button.dataset.atlasBack) selectState(button.dataset.atlasBack==="state"?state:"");
      if (button.dataset.atlasPlace) selectPlace(button.dataset.atlasPlace);
      const chosen=button.dataset.view;
      if (!chosen) return;
      if (chosen==="reset") selectState("");
      model?.adjust(chosen);
      if (["flat","relief","reset"].includes(chosen)) {
        root.querySelector('[data-view="flat"]').setAttribute("aria-pressed",String(chosen==="flat"));
        root.querySelector('[data-view="relief"]').setAttribute("aria-pressed",String(chosen!=="flat"));
      }
    });
    root.addEventListener("change",event=>{
      const field=event.target;
      if (field===stateSelect) selectState(field.value);
      if (field.id==="atlas-tour") {tourKey=field.value; departureId=""; render(true);}
      if (field.id==="atlas-fecha") {departureId=field.value; render(true);}
    });
    function activate(result) {
      if (!result) return;
      if (disposed) {result.destroy(); return;}
      model=result;
      for (const node of root.querySelectorAll(".atlas-vistas,.atlas-controles")) node.hidden=false;
      render();
      const place=data.byPlace.get(placeId);
      if (state) model.focus(place||A.statePoints.get(state),place?5.1:2.45);
    }
    function stillImage() {
      model?.destroy(); model=null;
      view.querySelector(".atlas-canvas")?.remove();
      view.querySelector("[data-pins]").replaceChildren();
      view.classList.remove("atlas-renderizado");
      for (const node of root.querySelectorAll(".atlas-vistas,.atlas-controles")) node.hidden=true;
      instruction.textContent="Explora por estado";
    }
    function usePortable() {
      if (disposed) return;
      stillImage();
      window.DTBInicio.load("relieve-portatil.js?v=5")
        .then(()=>disposed ? undefined : window.DTBRelievePortatil.create(view,callbacks))
        .then(activate)
        .catch(error=>{
          console.warn("DaT Un Break: se muestra la imagen del mapa",error);
          if (!disposed) stillImage();
        });
    }
    const callbacks={state:name=>selectState(name,true),destination:id=>id.startsWith("estado:")?selectState(id.slice(7),true):selectPlace(id,true),fallback:usePortable,
      hover(name,x,y) {
        hint.hidden=!name;
        if (!name) return;
        const count=data.byState.get(name)?.trips.length||0;
        hint.textContent=count?`${name} · ${countText(count,"salida")}`:name;
        hint.style.left=`${Math.max(7,Math.min(view.clientWidth-150,x+12))}px`;
        hint.style.top=`${Math.max(8,y-36)}px`;
      }
    };
    refresh(trips);
    if (location.protocol==="file:") usePortable();
    else import(window.DTBInicio.asset("relieve.js?v=5"))
      .then(module=>disposed ? undefined : module.createRelief(view,callbacks))
      .then(activate)
      .catch(usePortable);
    return {refresh,destroy() {disposed=true; model?.destroy();}};
  }
  function spreadMarkers(view,nodes) {
    const width=view.clientWidth,height=view.clientHeight;
    const separation=width<=460?27:31;
    const chosen=[];
    for (const node of nodes) {
      if (node.hidden) continue;
      const x=parseFloat(node.style.left)*width/100, y=parseFloat(node.style.top)*height/100;
      let nextX=x,nextY=y;
      const free=(a,b)=>chosen.every(([cx,cy])=>Math.hypot(a-cx,b-cy)>=separation);
      if (!free(x,y)) for (let i=1;i<=60;i++) {
        const angle=i*2.39996, radius=8*Math.sqrt(i);
        const a=x+Math.cos(angle)*radius,b=y+Math.sin(angle)*radius;
        if (a>14&&a<width-14&&b>20&&b<height-17&&free(a,b)) {nextX=a;nextY=b;break;}
      }
      chosen.push([nextX,nextY]);
      node.style.setProperty("--atlas-x",`${nextX-x}px`);
      node.style.setProperty("--atlas-y",`${nextY-y}px`);
    }
  }
  return {markup,mount,spreadMarkers};
})();
