"use strict";

// Renderiza la misma malla de elevación cuando no hay una GPU disponible.
window.DTBRelievePortatil = (() => {
  const WIDTH = 61, DEPTH = 39;
  const origin = {lon:-99.1332,lat:19.4326};
  const darkSide = [53,98,89,255], lightSide = [94,148,132,255], foot = [36,79,73,255];
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  let cached;

  function loadTexture(source) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{
        const tile=document.createElement("canvas");
        tile.width=image.naturalWidth;
        tile.height=image.naturalHeight;
        const ctx=tile.getContext("2d",{willReadFrequently:true});
        if (!ctx) return reject(Error("El navegador no ofrece Canvas 2D"));
        try {
          ctx.drawImage(image,0,0);
          resolve(ctx.getImageData(0,0,tile.width,tile.height));
        } catch (error) { reject(error); }
      };
      image.onerror=()=>reject(Error("No se pudo abrir la textura del relieve"));
      image.src=source;
    });
  }
  function readData() {
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src=window.DTBInicio.asset("assets/relieve/datos-locales.js");
      script.onload=()=>resolve(window.DTB_RELIEVE_LOCAL);
      script.onerror=()=>reject(Error("No se pudo abrir la malla de elevación"));
      document.head.append(script);
    });
  }
  function prepare() {
    cached ||= readData().then(decode);
    return cached;
  }
  function decode(source) {
    const raw=Uint8Array.from(atob(source.malla),character=>character.charCodeAt(0));
    const bytes=new DataView(raw.buffer);
    const columns=bytes.getUint16(0,true), rows=bytes.getUint16(2,true), count=columns*rows;
    const elevations=new Float32Array(count);
    for (let i=0;i<count;i++) elevations[i]=Math.pow(bytes.getUint16(4+i*2,true)/4700,.84)*4.75;
    const regions=raw.subarray(4+count*2);
    return Promise.all([loadTexture(source.tierra),loadTexture(source.agua)])
      .then(([land,water])=>({columns,rows,elevations,regions,land,water,data:source.limites}));
  }

  function terrainMesh(columns,rows,elevations,regions) {
    const xs=Math.min(185,columns), ys=Math.min(111,rows), vertices=[], triangles=[];
    for (let y=0;y<ys;y++) {
      const v=y/(ys-1), row=Math.round(v*(rows-1));
      for (let x=0;x<xs;x++) {
        const u=x/(xs-1), column=Math.round(u*(columns-1));
        const i=row*columns+column;
        const dx=(elevations[row*columns+Math.min(columns-1,column+1)]-elevations[row*columns+Math.max(0,column-1)])*(columns-1)/WIDTH/2;
        const dz=(elevations[Math.min(rows-1,row+1)*columns+column]-elevations[Math.max(0,row-1)*columns+column])*(rows-1)/DEPTH/2;
        const light=(1+dx*.33+dz*.43)/Math.sqrt(1+dx*dx+dz*dz);
        vertices.push({x:(u-.5)*WIDTH,y:elevations[i]+.018,z:(v-.5)*DEPTH,u,v,light:.67+clamp(light,-.2,1.1)*.35});
        if (x===xs-1||y===ys-1) continue;
        const nextRow=Math.round((y+1)/(ys-1)*(rows-1)), nextColumn=Math.round((x+1)/(xs-1)*(columns-1));
        if (!regions[i]&&!regions[row*columns+nextColumn]&&!regions[nextRow*columns+column]&&!regions[nextRow*columns+nextColumn]) continue;
        const point=y*xs+x;
        triangles.push(point,point+1,point+xs,point+1,point+xs+1,point+xs);
      }
    }
    return {vertices,triangles};
  }

  function rasterizer(ctx,width,height,regions,columns,rows,tones) {
    const image=ctx.createImageData(width,height);
    const pixels=image.data;
    const zBuffer=new Float32Array(width*height);
    zBuffer.fill(-Infinity);
    const statePixels=new Uint8Array(width*height);
    function triangle(a,b,c,texture,color,pickable=false) {
      const det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
      if (Math.abs(det)<.03) return;
      const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))), x1=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x)));
      const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))), y1=Math.min(height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
      const dxA=(b.y-c.y)/det, dyA=(c.x-b.x)/det, dxB=(c.y-a.y)/det, dyB=(a.x-c.x)/det;
      const startA=dxA*(x0+.5-c.x), startB=dxB*(x0+.5-c.x);
      const tw=texture?.width, th=texture?.height, texels=texture?.data;
      for (let y=y0;y<=y1;y++) {
        let wa=startA+dyA*(y+.5-c.y), wb=startB+dyB*(y+.5-c.y);
        let index=y*width+x0;
        for (let x=x0;x<=x1;x++,wa+=dxA,wb+=dxB,index++) {
          const wc=1-wa-wb;
          if (wa<-.0001||wb<-.0001||wc<-.0001) continue;
          const z=wa*a.depth+wb*b.depth+wc*c.depth;
          if (z<=zBuffer[index]) continue;
          const pixel=index*4;
          if (texels) {
            const u=clamp(wa*a.u+wb*b.u+wc*c.u,0,1), v=clamp(wa*a.v+wb*b.v+wc*c.v,0,1);
            const source=(Math.round(v*(th-1))*tw+Math.round(u*(tw-1)))*4;
            if (texels[source+3]<126) continue;
            const light=wa*a.light+wb*b.light+wc*c.light;
            const region=pickable?regions[Math.round(v*(rows-1))*columns+Math.round(u*(columns-1))]:0;
            const tint=tones[region];
            pixels[pixel]=texels[source]*light*(1-tint*.34);
            pixels[pixel+1]=texels[source+1]*light*(1+tint*.06);
            pixels[pixel+2]=texels[source+2]*light*(1-tint*.18);
            statePixels[index]=region;
          } else {
            pixels[pixel]=color[0]; pixels[pixel+1]=color[1]; pixels[pixel+2]=color[2];
            statePixels[index]=0;
          }
          pixels[pixel+3]=255;
          zBuffer[index]=z;
        }
      }
    }
    function paint() {
      for (let y=0;y<height-1;y++) for (let x=0;x<width-1;x++) {
        const i=y*width+x, region=statePixels[i];
        if (!region) continue;
        const right=statePixels[i+1], below=statePixels[i+width];
        if ((right&&right!==region)||(below&&below!==region)) {
          const p=i*4;
          pixels[p]=pixels[p]*.12+252*.88;
          pixels[p+1]=pixels[p+1]*.12+245*.88;
          pixels[p+2]=pixels[p+2]*.12+212*.88;
        }
      }
      ctx.putImageData(image,0,0);
    }
    return {triangle, statePixels, paint};
  }

  async function create(view,callbacks) {
    const {columns,rows,elevations,regions,land,water,data}=await prepare();
    if (!view.isConnected) return;
    const canvas=document.createElement("canvas");
    canvas.className="atlas-canvas";
    canvas.setAttribute("aria-hidden","true");
    const ctx=canvas.getContext("2d");
    if (!ctx) throw Error("El navegador no ofrece Canvas 2D");
    view.prepend(canvas);
    view.classList.add("atlas-renderizado");
    const overlay=view.querySelector("[data-pins]");
    const originLabel=document.createElement("span");
    originLabel.className="atlas-origen";
    originLabel.textContent="CDMX";
    originLabel.title="Salida de referencia: Ciudad de México";
    overlay.append(originLabel);
    const [west,east,south,north]=data.bounds;
    const surface=(lon,lat,offset=0)=>{
      const u=clamp((lon-west)/(east-west),0,1), v=clamp((north-lat)/(north-south),0,1);
      const position=Math.round(v*(rows-1))*columns+Math.round(u*(columns-1));
      return {x:(u-.5)*WIDTH,y:elevations[position]+offset,z:(v-.5)*DEPTH,u,v,light:1};
    };
    const {vertices,triangles}=terrainMesh(columns,rows,elevations,regions);
    const markers=new Map(), initialYaw=-.24, initialPitch=.96;
    const target={x:0,y:.4,z:0}, tones=new Float32Array(data.estados.length+1);
    const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
    let yaw=initialYaw, pitch=initialPitch, zoom=1, frame=0, drag=null, active=true, connectionTo=null, pickBuffer, motion=null;

    function draw(now) {
      if (motion) {
        const t=Math.min(1,(now-motion.start)/260), eased=1-(1-t)**3;
        for (const axis of ["x","y","z"]) target[axis]=motion.from[axis]+(motion.to[axis]-motion.from[axis])*eased;
        zoom=motion.zoom+(motion.final-motion.zoom)*eased;
        if (t===1) motion=null;
      }
      frame=0;
      const w=view.clientWidth,h=view.clientHeight;
      if (!active||!w||!h) return;
      const pixelRatio=Math.min(1.35,(drag?.moved||motion?720:1140)/w,850/h);
      const width=Math.max(1,Math.round(w*pixelRatio)), height=Math.max(1,Math.round(h*pixelRatio));
      if (canvas.width!==width) canvas.width=width;
      if (canvas.height!==height) canvas.height=height;
      const aspect=width/height;
      const worldWidth=(73+Math.max(0,aspect-1.65)*4)/zoom;
      const scale=width/worldWidth;
      const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
      function project(p) {
        const x=p.x-target.x, y=p.y-target.y, z=p.z-target.z;
        return {x:width/2+scale*(x*cy-z*sy),y:height/2-scale*(-x*sp*sy+y*cp-z*sp*cy),depth:x*cp*sy+y*sp+z*cp*cy,u:p.u,v:p.v,light:p.light};
      }
      const raster=rasterizer(ctx,width,height,regions,columns,rows,tones);
      const corners=(level,inset=0)=>[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>project({x:(u-.5)*(WIDTH+inset),y:level,z:(v-.5)*(DEPTH+inset),u,v,light:1}));
      function quad(a,b,c,d,texture,color) {
        raster.triangle(a,b,c,texture,color);
        raster.triangle(a,c,d,texture,color);
      }
      const lipTop=corners(-1.50,.6),lipBottom=corners(-1.88,.6);
      const edgeTop=corners(-.18,.22),edgeBottom=corners(-1.59,.22);
      for (let i=0;i<4;i++) {
        const j=(i+1)%4;
        quad(lipTop[i],lipTop[j],lipBottom[j],lipBottom[i],null,foot);
        quad(edgeTop[i],edgeTop[j],edgeBottom[j],edgeBottom[i],null,i%2?lightSide:darkSide);
      }
      quad(...corners(-1.50,.6),null,foot);
      quad(...corners(-.179,.22),null,darkSide);
      quad(...corners(-.16),water,null);
      const projected=vertices.map(project);
      for (let i=0;i<triangles.length;i+=3) {
        raster.triangle(projected[triangles[i]],projected[triangles[i+1]],projected[triangles[i+2]],land,null,true);
      }
      raster.paint();
      pickBuffer=raster.statePixels;
      if (connectionTo) {
        const a=surface(origin.lon,origin.lat,.45),b=surface(connectionTo.lon,connectionTo.lat,.45);
        const middle={x:(a.x+b.x)/2,y:Math.max(a.y,b.y)+2.5+Math.min(3.2,Math.hypot(a.x-b.x,a.z-b.z)/6),z:(a.z+b.z)/2};
        const start=project(a), control=project(middle), end=project(b);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(start.x,start.y);
        ctx.quadraticCurveTo(control.x,control.y,end.x,end.y);
        ctx.setLineDash([5*pixelRatio,4*pixelRatio]);
        ctx.lineWidth=1.8*pixelRatio;
        ctx.strokeStyle="#ba4b2d";
        ctx.stroke();
        ctx.restore();
      }
      function placeNode(node,position) {
        const point=project(position);
        node.hidden=point.x<0||point.x>width||point.y<0||point.y>height;
        node.style.left=point.x/width*100+"%";
        node.style.top=point.y/height*100+"%";
      }
      placeNode(originLabel,surface(origin.lon,origin.lat,.61));
      for (const {button,position} of markers.values()) placeNode(button,position);
      window.DTBAtlas.spreadMarkers(view,[...markers.values()].map(({button})=>button));
      if (motion) repaint();
    }
    function repaint() {
      if (!frame&&active) frame=requestAnimationFrame(draw);
    }
    function setMarkers(places,selected) {
      for (const {button} of markers.values()) button.remove();
      markers.clear();
      for (const place of places) {
        const button=document.createElement("button");
        button.type="button";
        button.className="atlas-pin atlas-pin-"+place.kind+(place.id===selected?" seleccionado":"");
        button.dataset.badge=place.badge||"";
        button.title=place.name;
        button.setAttribute("aria-label",place.name);
        button.setAttribute("aria-pressed",String(place.id===selected));
        const caption=document.createElement("span");
        caption.textContent=place.short||place.name;
        button.append(caption);
        button.addEventListener("click",()=>callbacks.destination(place.id));
        overlay.append(button);
        markers.set(place.id,{button,position:surface(place.lon,place.lat,.72)});
      }
      repaint();
    }
    function adjust(command) {
      motion=null;
      if (command==="in") zoom=Math.min(7.5,zoom*1.19);
      if (command==="out") zoom=Math.max(.82,zoom/1.19);
      if (command==="flat") { yaw=0; pitch=Math.PI/2-.002; }
      if (command==="relief"||command==="reset") { yaw=initialYaw; pitch=initialPitch; }
      if (command==="reset") { zoom=1; Object.assign(target,{x:0,y:.4,z:0}); }
      repaint();
    }
    function focus(place,scale) {
      const point=place?surface(place.lon,place.lat):{x:0,y:.4,z:0};
      if (reducedMotion.matches) {Object.assign(target,point); zoom=scale;}
      else motion={from:{...target},to:point,zoom,final:scale,start:performance.now()};
      repaint();
    }
    function setStates(activeStates,selected) {
      data.estados.forEach((state,index)=>{tones[index+1]=state===selected?.84:activeStates.includes(state)?.50:0;});
      repaint();
    }
    function stateAt(event) {
      if (!pickBuffer) return;
      const rect=canvas.getBoundingClientRect();
      const x=clamp(Math.floor((event.clientX-rect.left)/rect.width*canvas.width),0,canvas.width-1);
      const y=clamp(Math.floor((event.clientY-rect.top)/rect.height*canvas.height),0,canvas.height-1);
      return data.estados[pickBuffer[y*canvas.width+x]-1];
    }
    canvas.addEventListener("pointerdown",event=>{
      if (!event.isPrimary||event.button!==0) return;
      motion=null;
      callbacks.hover(null);
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,yaw,pitch,moved:false};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove",event=>{
      if (!drag) {
        if (event.pointerType==="mouse") {
          const rect=canvas.getBoundingClientRect();
          callbacks.hover(stateAt(event),event.clientX-rect.left,event.clientY-rect.top);
        }
        return;
      }
      if (drag.id!==event.pointerId) return;
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if (!drag.moved&&Math.hypot(dx,dy)<5) return;
      drag.moved=true;
      yaw=clamp(drag.yaw-dx*.006,-1.06,1.06);
      pitch=clamp(drag.pitch+dy*.006,.53,Math.PI/2-.002);
      repaint();
    });
    canvas.addEventListener("pointerup",event=>{
      if (drag&&!drag.moved) { const region=stateAt(event); if (region) callbacks.state(region); }
      drag=null;
      repaint();
    });
    canvas.addEventListener("pointercancel",()=>{drag=null;repaint();});
    canvas.addEventListener("pointerleave",()=>callbacks.hover(null));
    const sizes=typeof ResizeObserver==="function" ? new ResizeObserver(repaint):null;
    if (sizes) sizes.observe(view);
    else window.addEventListener("resize",repaint);
    repaint();
    return {setMarkers,adjust,focus,setStates,connection(place) {connectionTo=place;repaint();},destroy() {
      active=false;
      sizes?.disconnect();
      if (!sizes) window.removeEventListener("resize",repaint);
      cancelAnimationFrame(frame);
      for (const {button} of markers.values()) button.remove();
      originLabel.remove();
      canvas.remove();
    }};
  }
  return {create};
})();
