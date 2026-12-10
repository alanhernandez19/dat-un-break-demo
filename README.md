# DaT Un Break

Demo independiente de navegación y consulta de viajes. Las fichas y los precios proceden de la fuente pública de la agencia; la demo no confirma reservas ni disponibilidad.

## Publicación web

El sitio es estático y se publica desde la raíz de la rama `demo/dat-un-break`. La URL principal y `dist/index.html` cargan directamente la misma aplicación. `servidor.py` sirve la entrada de `dist/` para uso local.

Si cambia el HTML de entrada, edita `dist/index.html` y ejecuta `python sincronizar_entrada.py` para actualizar la entrada de GitHub Pages. No hace falta ejecutar este comando para abrir la demo.

El ZIP local y los temporales de prueba se excluyen del repositorio. Las fuentes y atribuciones del mapa están en [Fuentes.txt](dist/assets/relieve/Fuentes.txt).

## Abrir en el navegador

Abre `index.html` en un navegador moderno. El mapa, el catálogo y el asistente funcionan sin instalar programas. WhatsApp necesita conexión para abrir la conversación.

Si ya usas localhost, este comando abre la misma demo con el servidor que viene en la carpeta del proyecto.

```powershell
& "$env:USERPROFILE\anaconda3\python.exe" "$env:USERPROFILE\Documents\Codex\DaT_Un_Break_Windows\servidor.py"
```

El servidor abre la demo en el navegador. Mantén PowerShell abierto mientras la usas. Si ya está iniciado y acabas de actualizar el ZIP, recarga la página con `Ctrl + F5`.

## Explorar la demo

En el mapa puedes girar el relieve, cambiar a una vista cenital y entrar a un estado. Los estados con salidas tienen un tono más marcado. Dentro de cada estado puedes acercarte a un destino, elegir el tour y la fecha, y abrir su ficha. Cuando WebGL está desactivado o se abre el archivo directamente, el mapa gira y acerca el relieve con Canvas 2D. Las alturas están exageradas para que se aprecie el relieve. La línea entre CDMX y el destino indica la conexión, y los marcadores representan lugares o regiones de referencia. Consulta las [fuentes del mapa](dist/assets/relieve/Fuentes.txt).

El catálogo ofrece lista, calendario, filtros, fichas y galerías. El asistente acepta texto y respuestas guiadas, y abre una página de recomendaciones con las preferencias aplicadas. Desde cada ficha puedes calcular el total del grupo y abrir un mensaje en WhatsApp para consultar disponibilidad con la agencia.

El mapa, el buscador y el asistente comparten las etiquetas de destino. Puedes empezar por «Edo. Méx.» o «Puebla» y luego escribir «solo sábados». Si hay un error de una letra con una coincidencia clara, el asistente pide confirmación. La conversación vive en la página. Las salidas y sus detalles vienen del catálogo público y los cupos se consultan con la agencia.

En recomendaciones se muestran los resultados y las preferencias aplicadas. «Editar filtros» abre el catálogo con esa misma búsqueda.

El filtro «Cuándo» reúne días y fin de semana. Se pueden comparar hasta tres salidas desde el catálogo, el mapa o sus fichas. El comparador muestra localidad, fecha, duración y precio por persona, con acceso directo al destino en el mapa.

El carrusel de próximas salidas y la galería de cada viaje tienen controles propios. Los retratos del equipo, la maleta y el gráfico de testimonios provienen de la web pública de DaT Un Break y se sirven con el demo.

## Datos

La página consulta la misma fuente pública de productos que utiliza la web de la agencia. Si falla la consulta, muestra solo las salidas vigentes de la captura del 8 de diciembre de 2026. Da prioridad a descripciones y fotos válidas del catálogo actual y conserva la información local como respaldo. Confirma disponibilidad, condiciones y puntos de encuentro directamente con DaT Un Break.

## Cómo etiquetar nuevas salidas

La agencia puede seguir publicando en su plataforma habitual. El mapa lee las fechas y estados publicados. Para aclarar el destino de un tour nuevo, se puede incluir una sola línea en su descripción.

```text
[MAPA] Puebla | Cuetzalan [/MAPA]
```

Usa el nombre del estado y de la localidad principal. Cuando solo se conoce el estado, el mapa muestra una referencia regional. Las salidas pendientes de ubicación siguen disponibles en el catálogo.

## Pruebas

Las pruebas unitarias se ejecutan desde la raíz con Node.js 22 o posterior.

```powershell
node --test tests/logica.test.cjs
```

Para probar los recorridos en Chromium, instala Playwright y su navegador. Esta suite también usa Python para comprobar `servidor.py`. Define `DTB_PYTHON` si el ejecutable de Python tiene otra ruta.

```powershell
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node --test tests/*.test.cjs
```

Los recorridos usan un servidor local, una fecha fija para el catálogo incluido y respuestas simuladas del catálogo remoto. En Chromium también se ejecuta un recorrido con pantalla y controles táctiles de iPhone emulados.
