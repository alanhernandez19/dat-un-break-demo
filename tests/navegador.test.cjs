const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {spawn}=require('node:child_process');
const {test}=require('node:test');
const {pathToFileURL}=require('node:url');
const {chromium,devices}=require(process.env.DTB_PLAYWRIGHT || 'playwright');
const root=path.resolve(__dirname,'..'), prefix='/dat-un-break-demo/';
const referenceDate = new Date('2026-12-09T16:00:00Z');
const mime={'.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.webp':'image/webp','.bin':'application/octet-stream','.txt':'text/plain'};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://local').pathname;
 if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
 let rel=decodeURIComponent(pathname.slice(prefix.length));
 if(!rel||rel.endsWith('/'))rel+='index.html';
 const file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-store'});
 fs.createReadStream(file).pipe(res);
});
const trip='6a9886ade8caecfbe4d404f8';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const waitText=(page,selector,text)=>page.locator(selector).filter({hasText:text}).first().waitFor();
async function ficha(page){
 await page.locator('#atlas-estado').selectOption('Puebla');
 await page.locator('.atlas-localidades button').filter({hasText:'Cuetzalan'}).click();
 await page.locator('[data-place] a.atlas-enlace').click();
 await waitText(page,'main h1','Cuetzalan City Tour');
}
test('DaT Un Break en navegador',async suite=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+server.address().port+prefix;
 suite.after(()=>new Promise(resolve=>server.close(resolve)));
 const browser=await chromium.launch({timeout:15000});
 const check=async (name,fn,opts={})=>{
  const {route,allowErrors,...contextOpts}=opts;
  await suite.test(name, async () => {
  const context=await browser.newContext({viewport:{width:1366,height:900},...contextOpts});
  const page=await context.newPage();page.setDefaultTimeout(7500);
  await page.clock.setFixedTime(referenceDate);
  const errors=[],bad=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)bad.push(r.status()+' '+r.url());});
  await page.route('**/*',r=>{
   if (route) return route(r);
   const url=r.request().url();
   return url.startsWith(base)||url.startsWith('file:') ? r.continue() : r.abort();
  });
  try {
   await fn(page);
   if (!allowErrors) assert.deepEqual(errors,[],'Excepciones en la página');
   assert.deepEqual(bad,[],'Respuestas HTTP con error de archivos locales');
  } finally { await context.close(); }
  });
 };
 try {
  await check('Raíz y mapa WebGL, ficha, galería, total, WhatsApp y asistente',async page=>{
   const url=base+'?utm=whatsapp#mapa';
   const r=await page.goto(url);assert.equal(r.status(),200);assert.equal(r.request().redirectedFrom(),null);assert.equal(page.url(),url);
   await page.locator('.atlas-renderizado canvas').waitFor();assert.equal(await page.locator('.atlas-renderizado canvas').evaluate(c=>!!c.getContext('2d')),false);
   await page.getByRole('button',{name:'Desde arriba'}).click();
   await page.getByRole('button',{name:'Acercar',exact:true}).click();
   await page.getByRole('button',{name:'Restablecer vista'}).click();
   await ficha(page);await page.locator('#plan-count').selectOption('3');
   await waitText(page,'#total-grupo','$3,600');assert.equal(await page.locator('#plan-whatsapp').getAttribute('href'),'https://wa.link/2dsys9');
   const gallery=page.locator('[data-photo]');assert.ok(await gallery.count()>1);await gallery.nth(1).click();
   assert.equal(await gallery.nth(1).getAttribute('aria-pressed'),'true');
   await page.getByRole('button',{name:'Preguntar sobre este viaje'}).click();
   await page.locator('#chat[open]').waitFor();
   await page.locator('#chat-entrada').fill('¿Cuánto cuesta?');
   await page.locator('#chat-entrada').press('Enter');
   assert.ok(await page.locator('#chat-mensajes').innerText().then(t=>t.includes('¿Cuánto cuesta?')));
   await page.getByRole('button',{name:'Cerrar asistente'}).click();
   assert.equal(await page.locator('#chat[open]').count(),0);
  });
  await check('Ruta anterior, consulta y fragmento, móvil y segunda visita',async page=>{
   const url=base+'dist/index.html?utm=wa#salida/'+trip+'?count=2';
   assert.equal((await page.goto(url)).status(),200);assert.equal(page.url(),url);
   await waitText(page,'#total-grupo','$2,400');
   await page.reload();await waitText(page,'main h1','Cuetzalan City Tour');
   await page.locator('#menu-boton').click();await page.locator('#menu a[data-nav="viajes"]').click();
   await page.locator('main .tarjeta').first().waitFor();
   await page.goto(base+'#viajes?view=calendar');await waitText(page,'main','Calendario');
   await page.goto(base+'#viajes?q=Cuetzalan');await waitText(page,'main .tarjeta','Cuetzalan');
   assert.ok((await page.locator('main .tarjeta h3').allTextContents()).every(t=>t.includes('Cuetzalan')));
  },{...devices['iPhone 13']});
  await check('Sin WebGL y sin dialog nativo',async page=>{
   await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t.includes('webgl')?null:get.call(this,t,...a);};HTMLDialogElement.prototype.showModal=undefined;});
   await page.goto(base);await page.locator('.atlas-renderizado canvas').waitFor();
   assert.equal(await page.locator('.atlas-renderizado canvas').evaluate(c=>!!c.getContext('2d')),true);
   await ficha(page);
   await page.getByRole('button',{name:'Preguntar sobre este viaje'}).click();
   await page.locator('#chat[data-portatil][open]').waitFor();await page.locator('#chat-entrada').press('Escape');
   assert.equal(await page.locator('#chat[open]').count(),0);
  });
  await check('Pérdida de contexto gráfico devuelve Canvas 2D',async page=>{
   await page.goto(base);await page.locator('.atlas-renderizado canvas').waitFor();
   await page.locator('.atlas-renderizado canvas').evaluate(c=>{const gl=c.getContext('webgl2')||c.getContext('webgl');gl.getExtension('WEBGL_lose_context').loseContext();});
   await page.waitForFunction(()=>!!document.querySelector('.atlas-renderizado canvas')?.getContext('2d'));
   await ficha(page);
  });
  await check('Malla, respaldo dinámico e imágenes externas bloqueados',async page=>{
   await page.goto(base);await page.locator('.atlas-fallback').waitFor();await ficha(page);
   await page.goto(base+'#viajes');await page.locator('main .tarjeta').first().waitFor();
  },{route:r=>{const u=r.request().url();return u.startsWith(base)&&!u.includes('malla.bin')&&!u.includes('datos-locales.js')?r.continue():r.abort();}});
  await check('Arranque lento y recuperación cuando falla app.js',async page=>{
   const url=base+'?origen=whatsapp#viajes';await page.goto(url,{waitUntil:'commit'});
   await waitText(page,'#inicio-estado h1','México');
   await page.locator('#inicio-recuperar').waitFor();
   assert.equal(await page.locator('#inicio-recargar').evaluate(a=>a.href),url);
  },{route:async r=>{const u=r.request().url();if(u.includes('/app.js')){await sleep(1100);return r.abort();}return u.startsWith(base)?r.continue():r.abort();}});
  await check('Error de sintaxis en una dependencia esencial',async page=>{
   await page.goto(base);await page.locator('#inicio-recuperar').waitFor();
  },{allowErrors:true,route:r=>{const u=r.request().url();return u.includes('/logica.js')?r.fulfill({contentType:'text/javascript',body:'const ='}):u.startsWith(base)?r.continue():r.abort();}});
  await check('HTML útil con JavaScript desactivado',async page=>{
   assert.equal((await page.goto(base)).status(),200);
   await waitText(page,'#inicio-estado h1','México');assert.match(await page.locator('#inicio-estado').innerText(),/activa JavaScript/);
   assert.equal(await page.locator('#inicio-cargando').isVisible(),false);
   assert.equal(await page.getByRole('link',{name:'Consultar viajes con DaT Un Break'}).isVisible(),true);
  },{javaScriptEnabled:false});
  await check('API inválida conserva el catálogo de respaldo',async page=>{
   await page.goto(base+'#viajes');
   await page.locator('.tarjeta').first().waitFor();
   await waitText(page,'#pie','Catálogo público consultado');
  },{route:r=>{const u=r.request().url();return u.startsWith(base)?r.continue():u.includes('leadconnectorhq')?r.fulfill({json:{products:[],total:'error'}}):r.abort();}});
  await check('El catálogo vivo puede abrir una ficha nueva por enlace',async page=>{
   const newId='00000000000000000000000a';
   await page.goto(base+'#salida/'+newId);
   await waitText(page,'main h1','Cuetzalan de prueba');
  },{route:r=>{const u=r.request().url();return u.startsWith(base)?r.continue():u.includes('leadconnectorhq')?r.fulfill({json:{total:1,products:[{_id:'00000000000000000000000a',name:'Cuetzalan de prueba',amount:1000,description:'[INICIO] CDMX | 2027-01-09 [/INICIO] [MAPA] Puebla | Cuetzalan [/MAPA]'}]}}):r.abort();}});
  await check('Catálogo: paginación, búsqueda real y calendario',async page=>{
   await page.goto(base+'#viajes');
   const cards=page.locator('main .tarjeta');
   await cards.first().waitFor();
   const initial=await cards.count();
   await page.getByRole('button',{name:'Mostrar más viajes'}).click();
   assert.ok(await cards.count()>initial);
   await page.getByRole('searchbox',{name:'Destino o actividad'}).fill('Cuetzalán');
   await page.getByRole('button',{name:'Aplicar filtros'}).click();
   await waitText(page,'main .tarjeta','Cuetzalan');
   assert.ok((await cards.locator('h3').allTextContents()).every(title=>title.includes('Cuetzalan')));
   await page.getByRole('link',{name:'Limpiar',exact:true}).click();
   await page.getByRole('link',{name:'Calendario',exact:true}).click();
   const calendar=page.getByRole('region',{name:'Calendario de salidas'});
   const heading=calendar.getByRole('heading');
   const month=await heading.textContent();
   await calendar.getByRole('link',{name:'Siguiente'}).click();
   await page.waitForFunction(old=>document.querySelector('.mes-cabecera h2')?.textContent!==old,month);
   await calendar.getByRole('link',{name:'Anterior'}).click();
   await page.waitForFunction(old=>document.querySelector('.mes-cabecera h2')?.textContent===old,month);
   await calendar.locator('a.con-salidas').first().click();
   await calendar.locator('[aria-current="date"]').waitFor();
   await calendar.getByRole('link',{name:'Quitar el día'}).click();
   await calendar.locator('[aria-current="date"]').waitFor({state:'detached'});
  });
  await check('Un catálogo remoto válido sin salidas deja el calendario utilizable',async page=>{
   await page.goto(base+'#viajes?view=calendar');
   await waitText(page,'#pie','Catálogo público de DaT Un Break');
   await waitText(page,'main h2','Sin salidas que coincidan');
   const calendar=page.getByRole('region',{name:'Calendario de salidas'});
   await calendar.getByRole('heading',{name:/diciembre de 2026/i}).waitFor();
   await calendar.getByRole('link',{name:'Siguiente'}).click();
   await calendar.getByRole('heading',{name:/enero de 2027/i}).waitFor();
   assert.equal(await calendar.locator('a.con-salidas').count(),0);
  },{route:r=>{
   const url=r.request().url();
   if (url.startsWith(base)) return r.continue();
   if (url.includes('leadconnectorhq')&&r.request().resourceType()==='fetch') {
    return r.fulfill({json:{products:[],total:0}});
   }
   return r.abort();
  }});
  await check('Selección de fecha en el mapa y regreso desde la ficha',async page=>{
   await page.goto(base+'#mapa');
   await page.locator('#atlas-estado').selectOption('Puebla');
   await page.locator('.atlas-localidades').getByRole('button',{name:/Atlixco/}).click();
   const [initial,next]=await page.locator('#atlas-fecha option').evaluateAll(items=>items.map(item=>item.value));
   assert.notEqual(initial,next);
   await page.locator('#atlas-fecha').selectOption(next);
   await page.getByRole('link',{name:'Ver ficha del tour'}).click();
   await waitText(page,'main h1','Villa Iluminada');
   assert.equal(await page.locator('#plan-fecha').inputValue(),next);
   await page.locator('#plan-fecha').selectOption(initial);
   await page.waitForURL(url=>url.hash.includes(initial));
   await page.goBack();
   await page.waitForURL(url=>url.hash.includes(next));
  });
  await check('Asistente libre, recomendaciones y enlaces informativos',async page=>{
   await page.goto(base);
   await page.getByRole('button',{name:'Abrir el asistente de viajes'}).click();
   const input=page.locator('#chat-entrada');
   await input.fill('Pueblos mágicos para 3 viajeros con presupuesto de 2000');
   await input.press('Enter');
   await page.getByRole('button',{name:'Abrir mis recomendaciones'}).click();
   await waitText(page,'main h1','Viajes recomendados');
   assert.match(page.url(),/count=3/);
   assert.match(page.url(),/budget=2000/);
   const footer=page.locator('#pie');
   await footer.getByRole('link',{name:'Nosotros',exact:true}).click();
   await waitText(page,'main h1','Nosotros');
   await footer.getByRole('link',{name:'Preguntas frecuentes',exact:true}).click();
   await waitText(page,'main h1','Preguntas frecuentes');
   await page.locator('main details summary').first().click();
   assert.equal(await page.locator('main details[open]').count(),1);
   await footer.getByRole('link',{name:'Aviso de privacidad',exact:true}).click();
   await waitText(page,'main h1','Aviso de privacidad');
  });
  await check('Archivo HTML local: mapa y ficha',async page=>{
   await page.goto(pathToFileURL(path.join(root,'index.html')).href);
   await page.locator('.atlas-renderizado canvas').waitFor();
   assert.equal(await page.locator('.atlas-renderizado canvas').evaluate(c=>!!c.getContext('2d')),true);
   await ficha(page);
  });
  await check('Asistente guiado: preferencias y viajeros llegan a recomendaciones',async page=>{
   await page.goto(base);
   await page.getByRole('button',{name:'Abrir el asistente de viajes'}).click();
   const chat=page.locator('#chat');
   await chat.getByRole('button',{name:'Ayúdame a elegir'}).click();
   await chat.getByRole('button',{name:'Omitir nombre'}).click();
   await chat.getByRole('button',{name:'Pueblos mágicos'}).click();
   await chat.getByRole('button',{name:'Cualquier día'}).click();
   await chat.getByRole('button',{name:'2 personas'}).click();
   await chat.getByRole('button',{name:'Abrir mis recomendaciones'}).click();
   await waitText(page,'main h1','Viajes recomendados');
   const params=new URLSearchParams(new URL(page.url()).hash.split('?')[1]);
   assert.equal(params.get('category'),'Pueblos mágicos');
   assert.equal(params.get('count'),'2');
  });
  await check('El inicio tiene un límite de espera y ofrece recargar',async page=>{
   await page.clock.install({time:referenceDate});
   await page.goto(base+'?utm=wa#mapa',{waitUntil:'commit'});
   await waitText(page,'#inicio-estado h1','México');
   assert.equal(await page.locator('#inicio-recuperar').isVisible(),false);
   await page.clock.fastForward(12500);
   await page.locator('#inicio-recuperar').waitFor();
  },{route:async r=>{
   const u=r.request().url();
   if (u.includes('/app.js')) return; // Simula una respuesta que nunca llega.
   return u.startsWith(base)?r.continue():r.abort();
  }});
  await check('Un catálogo remoto lento no bloquea el catálogo local',async page=>{
   await page.clock.install({time:referenceDate});
   const requested=page.waitForRequest(r=>r.url().includes('leadconnectorhq')&&r.resourceType()==='fetch');
   await page.goto(base+'#viajes');
   await requested;
   await page.locator('.tarjeta').first().waitFor();
   await page.clock.fastForward(12500);
   await page.locator('.tarjeta').first().waitFor();
   await waitText(page,'#pie','Catálogo público consultado');
  },{route:r=>r.request().url().startsWith(base)?r.continue():undefined});
  const python=spawn(process.env.DTB_PYTHON || 'python',['servidor.py','--puerto','0','--sin-navegador'],{cwd:root,windowsHide:true});
  try{
   let timer;
   const url=await new Promise((resolve,reject)=>{
    timer=setTimeout(()=>reject(Error('El servidor de Python no inició')),6000);
    python.stdout.on('data',output=>{
     const match=String(output).match(/http:\/\/127\.0\.0\.1:\d+\//);
     if(match) resolve(match[0]);
    });
    python.once('error',reject);
    python.once('exit',code=>reject(Error('El servidor de Python terminó con código '+code)));
   }).finally(()=>clearTimeout(timer));
   await check('Servidor local de Windows',async page=>{assert.equal((await page.goto(url+'#salida/'+trip)).status(),200);await waitText(page,'main h1','Cuetzalan City Tour');},{route:r=>r.request().url().startsWith(url)?r.continue():r.abort()});
  }finally{python.kill();}
 } finally { await browser.close(); }
});
