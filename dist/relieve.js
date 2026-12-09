import * as THREE from "./assets/relieve/three.module.js";

const assets = new URL("./assets/relieve/", import.meta.url);
const WIDTH = 61, DEPTH = 39;
const origin = { lon: -99.1332, lat: 19.4326 };
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function resource(name) {
  return fetch(new URL(name, assets)).then(response => {
    if (!response.ok) throw Error("No se pudo abrir el archivo del mapa");
    return response;
  });
}

let preparation;
function prepare() {
  preparation ||= Promise.all([
    resource("limites.json").then(response => response.json()),
    resource("malla.bin").then(response => response.arrayBuffer()),
    new THREE.TextureLoader().loadAsync(new URL("tierra.webp", assets).href),
    new THREE.TextureLoader().loadAsync(new URL("agua.webp", assets).href)
  ]);
  return preparation;
}

export async function createRelief(view, callbacks) {
  const [data, bytes, landTexture, waterTexture] = await prepare();
  if (!view.isConnected) return;
  const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const canvas = renderer.domElement;
  canvas.className="atlas-canvas";
  canvas.setAttribute("aria-hidden","true");
  view.prepend(canvas);
  for (const texture of [landTexture,waterTexture]) {
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }

  const [west,east,south,north]=data.bounds;
  const grid = new DataView(bytes), columns = grid.getUint16(0,true), rows = grid.getUint16(2,true);
  const levels = new Uint16Array(bytes,4,columns*rows);
  const regions = new Uint8Array(bytes,4+levels.length*2);
  const world = (lon,lat) => [(lon-west)/(east-west)-.5, (north-lat)/(north-south)-.5];
  const height = meters => Math.pow(meters/4700,.84)*4.75;
  const at = (u,v) => Math.round(THREE.MathUtils.clamp(v+.5,0,1)*(rows-1))*columns + Math.round(THREE.MathUtils.clamp(u+.5,0,1)*(columns-1));
  const surface = (lon,lat,add=0) => {
    const [u,v] = world(lon,lat);
    return new THREE.Vector3(u*WIDTH,height(levels[at(u,v)]) + add,v*DEPTH);
  };

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-40,40,27,-27,.1,280);
  const ambient = new THREE.HemisphereLight(0xfffbde,0x536a60,2.22);
  scene.add(ambient);
  const daylight = new THREE.DirectionalLight(0xffeee2,2.05);
  daylight.position.set(-34,53,-35);
  scene.add(daylight);
  const fill = new THREE.DirectionalLight(0xe5f5ff,.64);
  fill.position.set(45,18,22);
  scene.add(fill);

  const terrain = new THREE.PlaneGeometry(WIDTH,DEPTH,columns-1,rows-1);
  terrain.rotateX(-Math.PI/2);
  const positions = terrain.attributes.position;
  for (let index=0;index<positions.count;index++) positions.setY(index,height(levels[index]));
  terrain.computeVertexNormals();
  const toneData=new Uint8Array(regions.length*4);
  const toneTexture=new THREE.DataTexture(toneData,columns,rows,THREE.RGBAFormat);
  toneTexture.needsUpdate=true;
  const regionData=new Uint8Array(regions.length*4);
  regions.forEach((region,index)=>{regionData[index*4]=region;regionData[index*4+3]=255;});
  const regionTexture=new THREE.DataTexture(regionData,columns,rows,THREE.RGBAFormat);
  regionTexture.minFilter=regionTexture.magFilter=THREE.NearestFilter;
  regionTexture.needsUpdate=true;
  const landMaterial=new THREE.MeshStandardMaterial({map:landTexture,color:0xdedbc9,roughness:1,alphaTest:.47,metalness:0});
  landMaterial.onBeforeCompile=shader=>{
    shader.uniforms.stateTone={value:toneTexture};
    shader.uniforms.stateRegion={value:regionTexture};
    shader.fragmentShader="uniform sampler2D stateTone;\nuniform sampler2D stateRegion;\n"+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
      float accent=texture2D(stateTone,vec2(vMapUv.x,1.0-vMapUv.y)).r;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,1.04,.76),accent);
      vec2 stateUV=vec2(vMapUv.x,1.0-vMapUv.y);
      float region=texture2D(stateRegion,stateUV).r;
      vec2 dx=dFdx(stateUV)*0.75, dy=dFdy(stateUV)*0.75;
      float neighbors[4];
      neighbors[0]=texture2D(stateRegion,stateUV+dx).r;
      neighbors[1]=texture2D(stateRegion,stateUV-dx).r;
      neighbors[2]=texture2D(stateRegion,stateUV+dy).r;
      neighbors[3]=texture2D(stateRegion,stateUV-dy).r;
      float border=0.0;
      for(int i=0;i<4;i++) border=max(border,step(0.001,neighbors[i])*step(0.001,abs(region-neighbors[i])));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.99,0.96,0.83),border*step(0.001,region)*0.88);
    `);
  };
  const land = new THREE.Mesh(terrain,landMaterial);
  scene.add(land);

  const walls = [];
  for (const ring of data.costa) {
    for (let i=1;i<ring.length;i++) {
      const a=surface(...ring[i-1]), b=surface(...ring[i]);
      walls.push(a.x,a.y,a.z, b.x,b.y,b.z, b.x,-.14,b.z, a.x,a.y,a.z, b.x,-.14,b.z, a.x,-.14,a.z);
    }
  }
  const wallGeometry = new THREE.BufferGeometry();
  wallGeometry.setAttribute("position",new THREE.Float32BufferAttribute(walls,3));
  wallGeometry.computeVertexNormals();
  scene.add(new THREE.Mesh(wallGeometry,new THREE.MeshStandardMaterial({color:0x54634e, roughness:1, side:THREE.DoubleSide})));

  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH,DEPTH),new THREE.MeshBasicMaterial({map:waterTexture}));
  ocean.rotation.x=-Math.PI/2;
  ocean.position.y=-.18;
  scene.add(ocean);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(WIDTH+.26,1.55,DEPTH+.24),new THREE.MeshStandardMaterial({color:0x4c817a, roughness:.78}));
  tray.position.y=-.98;
  scene.add(tray);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(WIDTH+.62,.38,DEPTH+.6),new THREE.MeshStandardMaterial({color:0x245551, roughness:.82}));
  lip.position.y=-1.65;
  scene.add(lip);

  const overlay = view.querySelector("[data-pins]");
  const originPin = document.createElement("span");
  originPin.className="atlas-origen";
  originPin.textContent="CDMX";
  originPin.title="Salida de referencia: Ciudad de México";
  overlay.append(originPin);
  const markerObjects = new Map();
  const target = new THREE.Vector3(0,.4,0);
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const defaultYaw = -.24, defaultPitch = .96;
  let yaw=defaultYaw, pitch=defaultPitch, zoom=1, frame=0, destroyed=false, drag=null, selectedLine=null, motion=null, hoverTime=0;

  function sync(now) {
    if (motion) {
      const t=Math.min(1,(now-motion.start)/270), eased=1-(1-t)**3;
      target.lerpVectors(motion.from,motion.to,eased);
      zoom=motion.zoom+(motion.final-motion.zoom)*eased;
      if (t===1) motion=null;
    }
    frame=0;
    if (destroyed) return;
    const width=view.clientWidth, heightPx=view.clientHeight;
    if (!width || !heightPx) return;
    const aspect=width/heightPx;
    const cameraWidth=(aspect<1.1 ? 73 : 73+Math.max(0,aspect-1.65)*4)/zoom;
    const cameraHeight=cameraWidth/aspect;
    camera.left=-cameraWidth/2; camera.right=cameraWidth/2;
    camera.top=cameraHeight/2; camera.bottom=-cameraHeight/2;
    camera.position.set(94*Math.cos(pitch)*Math.sin(yaw),94*Math.sin(pitch),94*Math.cos(pitch)*Math.cos(yaw)).add(target);
    camera.up.set(0,1,0);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    renderer.setSize(width,heightPx,false);
    try {
      renderer.render(scene,camera);
    } catch (error) {
      console.warn("DaT Un Break: error al dibujar el relieve",error);
      callbacks.fallback();
      return;
    }
    function place(node, point) {
      const p=point.clone().project(camera);
      node.hidden=Math.abs(p.x)>1.01 || Math.abs(p.y)>1.01;
      node.style.left=(p.x*.5+.5)*100+"%";
      node.style.top=(-p.y*.5+.5)*100+"%";
    }
    place(originPin,surface(origin.lon,origin.lat,.61));
    for (const {node,point} of markerObjects.values()) place(node,point);
    window.DTBAtlas.spreadMarkers(view,[...markerObjects.values()].map(({node})=>node));
    if (motion) update();
  }

  function update() {
    if (!frame&&!destroyed) frame=requestAnimationFrame(sync);
  }

  function setMarkers(places,selected) {
    for (const {node} of markerObjects.values()) node.remove();
    markerObjects.clear();
    for (const place of places) {
      const node=document.createElement("button");
      node.type="button";
      node.className="atlas-pin atlas-pin-"+place.kind+(place.id===selected ? " seleccionado" : "");
      node.dataset.badge=place.badge||"";
      node.title=place.name;
      node.setAttribute("aria-label",place.name);
      node.setAttribute("aria-pressed",String(place.id===selected));
      const caption=document.createElement("span");
      caption.textContent=place.short || place.name;
      node.append(caption);
      node.addEventListener("click",()=>callbacks.destination(place.id));
      overlay.append(node);
      markerObjects.set(place.id,{node,point:surface(place.lon,place.lat,.72)});
    }
    update();
  }

  function connection(place) {
    if (selectedLine) {
      scene.remove(selectedLine);
      selectedLine.geometry.dispose();
      selectedLine.material.dispose();
      selectedLine=null;
    }
    if (place) {
      const a=surface(origin.lon,origin.lat,.4), b=surface(place.lon,place.lat,.4);
      const middle=a.clone().lerp(b,.5);
      middle.y=Math.max(a.y,b.y)+2.4+Math.min(a.distanceTo(b)/6,3.2);
      const path=new THREE.QuadraticBezierCurve3(a,middle,b);
      const geometry=new THREE.BufferGeometry().setFromPoints(path.getPoints(68));
      selectedLine=new THREE.Line(geometry,new THREE.LineDashedMaterial({color:0xc84124,dashSize:.68,gapSize:.38,depthTest:false}));
      selectedLine.computeLineDistances();
      selectedLine.renderOrder=2;
      scene.add(selectedLine);
    }
    update();
  }

  function stateAt(event) {
    const rectangle=canvas.getBoundingClientRect();
    pointer.set((event.clientX-rectangle.left)/rectangle.width*2-1,1-(event.clientY-rectangle.top)/rectangle.height*2);
    ray.setFromCamera(pointer,camera);
    for (const hit of ray.intersectObjects([land,ocean])) {
      const region=regions[at(hit.point.x/WIDTH,hit.point.z/DEPTH)];
      if (region) {
        return data.estados[region-1];
      }
    }
  }

  function adjust(command) {
    motion=null;
    if (command==="in") zoom=Math.min(7.5,zoom*1.19);
    if (command==="out") zoom=Math.max(.82,zoom/1.19);
    if (command==="flat") { yaw=0; pitch=Math.PI/2-.002; }
    if (command==="relief") { yaw=defaultYaw; pitch=defaultPitch; }
    if (command==="reset") { yaw=defaultYaw; pitch=defaultPitch; zoom=1; target.set(0,.4,0); }
    update();
  }

  function focus(place,scale) {
    const point=place?surface(place.lon,place.lat):new THREE.Vector3(0,.4,0);
    if (reducedMotion.matches) {target.copy(point); zoom=scale;}
    else motion={from:target.clone(),to:point,zoom,final:scale,start:performance.now()};
    update();
  }
  function setStates(active,selected) {
    const mask=new Uint8Array(data.estados.length+1);
    data.estados.forEach((state,index)=>{mask[index+1]=state===selected?220:active.includes(state)?140:0;});
    for (let i=0;i<regions.length;i++) toneData[i*4]=mask[regions[i]];
    toneTexture.needsUpdate=true;
    update();
  }

  canvas.addEventListener("pointerdown",event=>{
    if (!event.isPrimary || event.button!==0) return;
    motion=null;
    callbacks.hover(null);
    drag={id:event.pointerId, x:event.clientX, y:event.clientY, yaw, pitch, moved:false};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",event=>{
    if (!drag) {
      const now=performance.now();
      if (event.pointerType==="mouse"&&now-hoverTime>100) {
        hoverTime=now;
        const rect=canvas.getBoundingClientRect();
        callbacks.hover(stateAt(event),event.clientX-rect.left,event.clientY-rect.top);
      }
      return;
    }
    if (event.pointerId!==drag.id) return;
    const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
    if (Math.hypot(dx,dy)<5&&!drag.moved) return;
    drag.moved=true;
    const scale=reducedMotion.matches?.004:.006;
    yaw=THREE.MathUtils.clamp(drag.yaw-dx*scale,-1.06,1.06);
    pitch=THREE.MathUtils.clamp(drag.pitch+dy*scale,.53,Math.PI/2-.002);
    update();
  });
  canvas.addEventListener("pointerup",event=>{
    if (drag&&!drag.moved) { const region=stateAt(event); if (region) callbacks.state(region); }
    drag=null;
  });
  canvas.addEventListener("pointercancel",()=>{drag=null;});
  canvas.addEventListener("pointerleave",()=>callbacks.hover(null));
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    callbacks.fallback();
  },{once:true});
  const dimensions=new ResizeObserver(update);
  dimensions.observe(view);
  view.classList.add("atlas-renderizado");
  update();
  return {setMarkers, connection, adjust, focus, setStates, destroy() {
    destroyed=true;
    dimensions.disconnect();
    cancelAnimationFrame(frame);
    scene.traverse(object=>{
      object.geometry?.dispose();
      object.material?.dispose();
    });
    toneTexture.dispose();
    regionTexture.dispose();
    renderer.dispose();
    canvas.remove();
  }};
}
