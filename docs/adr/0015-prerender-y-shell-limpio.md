# Páginas públicas prerenderizadas y shell limpio para la app

**Estado:** vigente.

## Contexto

Divizy es una SPA: el HTML que entrega el hosting es un `#root` vacío y todo se dibuja con JavaScript. Eso deja a Google y a las vistas previas de WhatsApp, X o Slack sin texto, sin título ni descripción propios y sin imagen. Solo dos páginas son públicas y valen la pena indexar: `/` (la bienvenida, para quien aún no tiene grupos) y `/preguntas`. Todo lo demás es privado o no existe: `/groups/**` son los grupos de la persona, `/shared#...` lleva los datos de un grupo en el link, y cualquier otra ruta es un 404 que el hosting responde con 200.

Ese mismo `index.html` es hoy el **shell**: el destino del rewrite de Firebase para toda ruta sin punto y el `navigateFallback` del service worker. Si simplemente se prerenderiza `index.html`, el shell trae la bienvenida pintada: cada `/groups/abc/expenses` mostraría un instante la bienvenida (con el canonical y las etiquetas Open Graph de la portada) antes de que React monte.

## Decisión

- **Dos tipos de archivo en `dist/`.** `app.html` es el **shell limpio**: `#root` vacío, título genérico, `<meta name="robots" content="noindex">`, sin canonical. `index.html` y `preguntas.html` son las **páginas prerenderizadas**: el shell más la app ya dibujada dentro de `#root` y, en el head, título, descripción, canonical, Open Graph, Twitter card y JSON-LD. El shell nunca se modifica.
- **Quién escribe cada uno.** Un plugin de Vite (`scripts/seo-plugin.mjs`) renombra el `index.html` de Vite a `app.html` y emite `robots.txt` y `sitemap.xml`. Después `scripts/prerender.mjs` sirve `dist/` (donde toda ruta es el shell), abre `/` y `/preguntas` en Chromium con movimiento reducido, tema claro, almacenamiento vacío y sin red externa, espera el contenido real y escribe los dos archivos. Falla si la página escribe errores en la consola. `npm run build` encadena los tres pasos.
- **Quién reparte qué.**

  | Ruta                                     | Archivo            |
  | ---------------------------------------- | ------------------ |
  | `/`                                      | `index.html`       |
  | `/preguntas`                             | `preguntas.html`   |
  | cualquier otra ruta sin punto            | `app.html` (shell) |
  | `/assets/*`, `sw.js`, `robots.txt`, etc. | el archivo mismo   |

  En producción lo hace `firebase.json` (el archivo estático `index.html` gana para `/`; un rewrite exacto lleva `/preguntas` a `preguntas.html`; el rewrite general `^[^.]*$` apunta a `app.html`). `vite preview` y el servidor de los E2E usan la misma tabla (`scripts/hosting-routes.mjs`), y `scripts/hosting.test.mjs` comprueba que `firebase.json` y esa tabla coinciden.

- **Service worker.** `navigateFallback: 'app.html'`. Las páginas prerenderizadas no se precachean (el manifest de Workbox se genera antes de prerenderizar): con el service worker activo, `/` y `/preguntas` también reciben el shell, y la app dibuja lo mismo. Es lo más simple y correcto; sin conexión no cambia nada.
- **Rutas privadas, nunca indexadas.** `X-Robots-Tag: noindex` para `/groups`, `/groups/**`, `/shared` y `/shared/**`; `Disallow` en `robots.txt` para `/groups` y `/shared`; y el shell trae `noindex` para el resto (404 incluidos). Las páginas prerenderizadas no lo traen. Dentro de la app, `usePageMeta` mantiene título, descripción, canonical y robots según la ruta.
- **Una sola dirección.** `SITE_URL` (`src/lib/seo/site.mjs`) alimenta sitemap, robots, canonical, Open Graph y JSON-LD. Es JavaScript plano con `.d.mts` porque lo leen el build (Node) y la app.
- **Sin salto al montar.** React monta con `createRoot`, que reemplazaría la página por un esqueleto mientras carga el chunk de la pantalla. `holdPrerenderedPage` (`src/app/prerendered.ts`) mueve el contenido prerenderizado a una cubierta inerte encima de `#root` y la quita en el mismo cuadro en que la app muestra contenido real (con un tope de 5 s). Quien ya tiene grupos guardados nunca ve la bienvenida: un script en el head de `/` marca `<html data-returning>` antes del primer pintado y el CSS esconde el contenido.
- **JSON-LD de las preguntas.** Se arma en el prerender con las preguntas de la página ya dibujada (`extractFaqEntries`), no con una copia. Un test compara ese resultado con `QUESTIONS` y un E2E lo compara con lo visible.
- **CI.** El job `check` instala Chromium (con la misma caché de navegadores que el job E2E) porque su `dist` es lo que se publica. Los jobs E2E y visual construyen con `npm run build`, así que también prerenderizan y prueban lo mismo que se publica.
- **`SKIP_PRERENDER=1`** omite el prerender (sin navegador): `dist/` queda sin `index.html` y toda ruta recibe el shell, que es correcto pero `noindex`. Es solo para desarrollo.

## Considered Options

- **Prerenderizar `index.html` y usarlo como shell.** Descartado: parpadeo de la bienvenida en todas las rutas de la app y canonical/OG de la portada en páginas privadas.
- **Servir `index.html` limpio y prerenderizado con un rewrite para `/`.** No funciona: Firebase entrega un archivo estático existente antes de mirar los rewrites. Por eso el shell cambia de nombre.
- **`hydrateRoot` sobre la página prerenderizada.** Descartado: el contenido depende de `localStorage` (bienvenida o lista de grupos) y cada diferencia sería un error de hidratación en la consola.
- **Prerenderizar con SSR en Node (`renderToString`).** Descartado: la app usa `window`, `localStorage` y componentes cargados con `React.lazy`; Chromium muestra exactamente lo que ve la persona.
- **Un servicio de prerender (Prerender.io o similar).** Descartado: agrega un servidor y un costo a una app sin backend (ADR 0002).
- **Archivos estáticos escritos a mano** (`robots.txt`, `sitemap.xml`). Descartado: repetirían la dirección de producción en varios lugares.

## Consequences

- El build necesita Chromium (Playwright). En local sirve `PW_CHROMIUM_PATH` o el navegador de Playwright; sin él, `SKIP_PRERENDER=1`.
- `/` y `/preguntas` tienen contenido para rastreadores y vistas previas; quien abre la app ve lo mismo antes de que React monte.
- Si la bienvenida o las preguntas cambian, el prerender lo recoge solo en el siguiente build; `public/og-image.png` se regenera a mano (`scripts/generate-og-image.mjs`).
- Los archivos `/preguntas.html` y `/index.html` también responden con 200; el canonical apunta a las direcciones sin extensión.
- Robots bloquea el rastreo de `/groups` y `/shared`, así que Google no llega a leer su `noindex`; el encabezado y la meta cubren los casos en que alguien enlaza esas direcciones.
- Cambiar a un dominio propio: `SITE_URL`, el dominio en Firebase y volver a verificar en Search Console.
