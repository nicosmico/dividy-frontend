# Medición anónima con PostHog

**Estado:** vigente.

## Contexto

Hoy no sabemos si alguien usa Divizy, qué hace ni qué errores le salen: no hay servidor, no hay cuentas y los datos viven en el teléfono (ADR 0002). Eso es una promesa de producto, y no se toca: **los grupos, los nombres, los montos y las descripciones de los gastos no salen del dispositivo**.

Al mismo tiempo, el dueño del producto necesita saber cuántas personas llegan, cuántas crean un grupo, si vuelven, si instalan la app y qué errores aparecen, y quiere que agentes de IA puedan consultar eso (uso y errores) con el servidor MCP oficial de PostHog. Hay un solo proyecto de PostHog, en el plan gratis, compartido con otras apps del dueño.

## Decisión

Medir con `posthog-js`, de forma anónima y sin tocar la promesa, bajo estas reglas (cada una tiene su test):

**Qué nunca sale:** nombres de miembros o de grupos, montos, descripciones, ids, la query de la URL ni el hash (los links compartidos llevan el grupo entero en `#v3.…`).

**Direcciones.** Las URL salen como _plantilla de ruta_, sin hash ni query: `/`, `/groups/new`, `/groups/[id]/expenses|balances|members`, `/shared`, `/shared/expenses|balances`, `/shared/[id]/…`, `/preguntas`, `/[other]`. El referrer queda solo en su origen. Se hace en `before_send` de posthog-js (`src/lib/analytics/sanitize.ts`), que además **descarta cualquier evento que no sea uno de los nuestros** (autocapture, web vitals, `$pageleave`, flags...) y reescribe todas las propiedades con forma de dirección (`$current_url`, `$pathname`, `$referrer`, `$session_entry_*`, `$initial_*`) y quita el título de la página. En las excepciones se conservan mensaje y stack, pero cualquier dirección que mencionen pierde hash y query (y las rutas de la app pasan a plantilla).

**Qué pasa desde nuestro código.** Un puerto pequeño (`src/lib/analytics`): `track(evento, props)` y `captureError(error)`. `track` está tipado con la unión de eventos permitidos y las propiedades exactas de cada uno: no hay un campo libre donde pasar un nombre o un monto por error (hay `@ts-expect-error` que lo prueban). Sin medición activa no hacen nada. Los eventos anteriores a la carga de posthog-js esperan en una cola acotada (30) y se envían al cargar.

**Sin cookies ni identificador persistente.** `persistence: 'memory'`, `person_profiles: 'never'`, sin `identify`, sin autocapture, sin pageviews ni pageleave automáticos (mandamos los nuestros al cambiar de ruta, por ruta y sin contar cambios de query o hash), sin grabación de sesiones, encuestas, mapas de calor, clics muertos, web vitals ni feature flags, y se respeta «No rastrear» del navegador. Cada visita es anónima y separada. Como no hay id, «gente que vuelve» sale de propiedades propias: `visit_number` (el contador por dispositivo de la invitación a instalar, `divizy.install.visits`; `"1"`…`"9"`, `"10+"`, o `"unknown"` si el dispositivo no puede contar) y `standalone` (abierta como app instalada).

**Solo en producción.** Se activa únicamente si la versión del build (`APP_VERSION`) cumple `^\d{4}\.\d{2}\.\d{2}\.\d+$`, la clave no está vacía y `navigator.webdriver` no es `true`. Vistas previas («Vista previa · PR n»), `desarrollo` y los builds de e2e (versión fija `2026.01.01.1`, que sí parece de producción: los frena `webdriver`) nunca cargan posthog-js.

**Carga diferida.** `posthog-js` va en su propio chunk, con `import()` dinámico, después de montar la app y cuando el navegador está ocioso (`requestIdleCallback`, con tope de 4 s; `setTimeout` donde no existe). No cuenta en el JS inicial.

**Propiedades globales:** `app: 'divizy'` y `version: APP_VERSION` en todos los eventos (registradas y reforzadas en `before_send`).

**Errores.** `capture_exceptions` de posthog-js (errores no atrapados y promesas rechazadas, sin `console.error`) y `captureError` desde `ErrorBoundary` (salvo el caso de un archivo viejo tras una versión nueva, que recarga la página).

**Eventos** (snake_case): `$pageview`, `group_created` (`currency`, `member_count`), `expense_added` (`split_mode`: `equal`/`exact`/`percent`/`shares`, `member_count`: miembros del grupo), `payment_recorded`, `payments_enabled` (`source`: `balances_card`/`group_settings`; ADR 0014), `payments_card_dismissed`, `share_link_created`, `summary_shared`, `shared_link_opened`, `snapshot_copied` (sin propiedades; ADR 0013), `install_card_shown`, `install_card_dismissed`, `install_clicked` (`platform`, `source`: `header`/`card`/`faq`; solo un toque en «Instalar», no una instalación), `install_prompt_answered` (`outcome`: `accepted`/`dismissed`, `source`; la respuesta al diálogo del navegador en Android), `app_installed` (el navegador confirmó la instalación, `appinstalled`; solo Chromium) y `first_opened_as_app` (la primera vez que Divizy corre como app instalada en ese dispositivo, una marca `divizy.install.first-app-open`; la única señal que también sirve en iPhone). Todos llevan además `visit_number` y `standalone`. En la interfaz hay un solo botón de compartir («Compartir resumen»/«Copiar resumen»), que arma el link de solo lectura: cada compartido o copiado con éxito cuenta `summary_shared`, y `share_link_created` además si el resumen llevó link.

**Transparencia.** Preguntas frecuentes lo dice: «¿Divizy mide algo?».

La clave del proyecto es pública por diseño (va en toda página que usa PostHog) y vive en `src/lib/analytics/config.ts`, con el host de la región EU (`https://eu.i.posthog.com`; la de EE. UU. sería `https://us.i.posthog.com`).

## Consecuencias

- Los bloqueadores de anuncios y el «No rastrear» hacen que se cuente de menos: son cifras de orden de magnitud, no un censo.
- Los eventos que ocurren sin conexión o antes de que cargue la librería y se pierde la página, se pierden.
- Sin id persistente no hay usuarios únicos ni retención exacta: solo visitas y la propiedad `visit_number`.
- **El proyecto se comparte con otras apps: al consultar datos (también por MCP) hay que filtrar siempre por `app = divizy`.** Está en `CLAUDE.md`.
- La IP la ve PostHog al recibir la petición; conviene activar «Discard IP data» en el proyecto (ajuste del proyecto, no del código).
- El mensaje de una excepción puede contener texto de la app; se limpian las direcciones, pero el mensaje se conserva a propósito para poder arreglar el error. El código no pone nombres ni montos en los mensajes de error.
- Pesa: el chunk de posthog-js son ~125 kB gzip (se carga ocioso; el service worker lo precachea como los demás). Si molesta, posthog-js ofrece builds parciales; se probó el `slim` y, con las extensiones de errores, no ahorraba.
- Agregar un evento o una propiedad exige tocar `src/lib/analytics/events.ts` y el test del sanitizador: es a propósito.
