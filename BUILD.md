# Build de la web (HTML generado con Node + esbuild)

La web es **HTML estático por página**, generado por `build.mjs`, con un poco de
JavaScript en "islas" para lo que se mueve (modales, galerías, formulario…). La
carta es la excepción: se pinta en el borde de Cloudflare en cada petición con la
carta viva de KV. No hay framework en el navegador.

## Configuración en Cloudflare Pages (ya aplicada)

- **Build command:** `npm ci && node build.mjs`
- **Build output directory:** `dist`

`build.mjs`, `src/` y los JSON se versionan; `dist/`, `node_modules/` y
`functions/_generado/` van en `.gitignore` (los genera el build). `galerias.json`
y `eventos.json` se editan en el repo: cada push a `main` dispara un rebuild.
La carta (`menu.json` / KV) no necesita build: ver más abajo.

## Qué hace `build.mjs`

`node build.mjs` genera `dist/`:

1. **Islas** (`src/islas/`): un solo `assets/islas.<hash>.js` (≈17 kB, ~6 kB gzip),
   minificado con esbuild, cargado con `defer`. Cada isla busca su elemento y, si la
   página no lo tiene, no hace nada.
2. **CSS**: `styles-2.css` + `styles.css` (en ese orden, replicando la cascada del
   `@import` original) minificados en `assets/dumdum.<hash>.css`.
3. **Páginas**: una función por página en `src/html/paginas/` devuelve
   `{ titulo, desc, cuerpo, ld }`; `documento()` (`plantilla.mjs`) la envuelve en el
   `<head>` completo (title, description, canónica, `hreflang`, Open Graph, JSON-LD,
   fuentes, CSS e islas). Cada página se escribe dos veces: `/ruta` y `/en/ruta`
   (`dist/en/…`). Más `404.html` y `en/404.html`, que Cloudflare sirve con estado
   404 real. El build comprueba que existan todas las imágenes referenciadas y los
   recursos del `<head>`; si falta algo, aborta.
4. **La carta para el edge**: `src/html/carta-edge.mjs` (documento + shell +
   platos) se empaqueta con las constantes resueltas (analítica, hashes, locales,
   SEO) en `functions/_generado/carta.js`. Pages empaqueta `functions/` después.
   También escribe `functions/_generado/sitemap.js` (rutas y fecha del último commit
   del contenido de cada página) para `functions/sitemap.xml.js`, que sirve el
   sitemap en el edge: las 7 rutas en los dos idiomas con `hreflang`, y la carta
   fechada por el panel (KV `updated`).
5. **Estáticos**: `img/`, `panel/`, favicons, `robots.txt`
   y `menu.base.json` (copia de `menu.json`, respaldo de la carta).
6. **`_redirects`** y **`_headers`**, generados a partir de todas las rutas limpias
   en los dos idiomas (barra final → 301; HTML `no-cache`; `/assets/*` inmutable).

En local (sin `CF_PAGES`) copia además `dev/*.html` (el visor `marco.html`).

## Dónde vive cada cosa (`src/html/`)

- `plantilla.mjs`: `idioma(lang, rutasEn)` (`t(es, en)`, `ruta(p)`), `documento()`,
  `archivoDe()`, `esc()`. El script de idioma preferido va el primero del `<head>`.
- `shell.mjs`: topbar, flotante "Pide ya", modales (pedir, reservar, DISH),
  footer y `specFoot()`. `esqueleto()` monta una página a partir de su `<main>`.
- `locales.mjs`: los datos de los dos locales (FUENTE ÚNICA). Con `soloEventos: true`
  (hoy, Bernabéu) el local no tiene mesa, domicilio, recogida ni horario: sus botones
  de reservar llevan al formulario de `/eventos`.
- `seo.mjs`: título, descripción e imagen para compartir por ruta (`t`/`d` en español,
  `te`/`de` en inglés, `og` → `img/og/<og>.jpg`, 1200×630).
- `analitica.html`: Consent Mode v2 → Cookiebot (síncrono) → GA4 (solo en
  producción) y el listener global de conversiones. **No alterar ese orden.**
- `ld-global.json`: JSON-LD del restaurante con los dos locales (lo llevan las
  páginas sin JSON-LD propio).
- `enlaces.mjs`, `texto.mjs` (mini-markdown, saneador), `imagenes.mjs` (srcset),
  `galeria.mjs`, `embeds.mjs`, `carta.mjs` (la carta y sus alérgenos).
- `paginas/`: `home`, `menu`, `locales`, `local` (fichas), `eventos`, `contacto`, `404`.

## La carta (`/menu`, `/en/menu`)

No es un archivo: `functions/menu.js` y `functions/en/menu.js` (vía
`functions/_lib/carta.js`) leen la carta viva de KV (binding `MENU`, la escribe
el panel) o `/menu.base.json` si falta, y la pintan en cada petición con
`functions/_generado/carta.js`. Caché corta (`max-age=15, stale-while-revalidate=60`),
como `menu.json`. Lleva datos estructurados `schema.org/Menu`. La barra final se
normaliza en la propia función (`_redirects` no alcanza a las funciones).

**Secciones.** La carta es una lista de secciones (`sections[]`: `id`, `title`,
`title_en`, `note`, `note_en`, `items`), y el panel las gestiona: crear, nombrar en
ES/EN, escribir su nota, ordenar y borrar (solo vacías). El `id` es estable una vez
publicado (sale como clase `section--<id>` y la home busca `dumplings`; por eso esa
no se puede borrar). Una sección sin platos visibles no se pinta ni entra en el
JSON-LD. Solo `postres` y `bebidas` tienen maquetación propia; el resto usa la
estándar. `functions/api/menu.js` rechaza al guardar secciones sin `id`/`title`/`items`
o con `id` repetido.

**Colaboraciones especiales con otra marca.** Un plato con `colab: { marca, logo }` sale en la carta del móvil
como una caja negra (`--black`) con su foto a la vista, una pastilla «Colaboración especial» y una placa crema con
«con» + el logo («with» en inglés). Se activa en el panel (grupo «Colaboración especial» del plato). Necesita marca, logo y foto del
plato; si falta algo, el plato sale normal. Manda sobre «Destacado». En escritorio el plato ya lleva foto: la placa va encima y la ficha
va en `--black` con todo en crema, como la del destacado va en rojo. Cada colaboración es enlazable: `/menu#colab-<id del plato>`.
- `src/html/colab.mjs` (`colabDe`): única fuente de lo que es una colaboración válida; lo usan la carta y `functions/api/menu.js`,
  que rechaza al guardar una colaboración sin marca (≤ 60 letras), sin logo propio (`/img/menu/` o `/img/colab/`) o sin foto.
- **Tamaño del logo: 360 × 120 px como máximo** (`LOGO_MAX_W/H` en `colab.mjs`; el panel tiene las mismas cifras en `LOGO_W/H`).
  Es la caja del logo en la carta (116 × 40 px, `.colab-placa img`) por 3, la densidad de un iPhone Pro: más grande solo pesa,
  más pequeño se ve borroso. El panel lo recorta (quita el margen blanco o transparente), lo reduce a un PNG de ese tamaño
  y nunca amplía una imagen de píxeles (solo un SVG se dibuja grande); si el original es pequeño (menos de ×2 de densidad al
  encajarlo en la caja) avisa de que puede verse borroso. `functions/api/upload.js` `kind=logo` exige PNG, ≤ 500 KB, la firma
  del archivo y las dimensiones de la cabecera, y lo guarda en R2 como `logo-<plato>-<ts>.png`. La placa pinta el logo con
  `mix-blend-mode: multiply`, así que un fondo blanco se funde con el crema. Un logo blanco o muy claro no se vería: haría falta
  una placa oscura (no existe todavía).
- **No se guarda a medias.** Con la colaboración activada y sin marca, logo o foto del plato, el panel desactiva los dos botones
  «Guardar cambios», dice en rojo qué falta (y un «Ir al plato» si estás en otro) y marca el campo; el servidor también lo rechaza.

**Disponibilidad por días de la semana.** Cada plato puede salir solo algunos días: `dias: [1..7]` (ISO: 1 = lunes … 7 = domingo).
Sin el campo, o con los siete, el plato sale **todos los días** (valor por defecto: los platos ya existentes no se tocan, y el panel
guarda «todos los días» sin escribir el campo). Se edita en el grupo «Disponibilidad» del plato, bajo Alérgenos (siete botones
Lun–Dom y atajos «Todos los días», «Entre semana» y «Fin de semana»). No es lo mismo que «Disponible»: ese interruptor oculta el plato
siempre.
- **Qué día cuenta:** el de **Madrid** (`diaSemanaMadrid` en `src/html/disponibilidad.mjs`), no el del servidor ni el del cliente. La
  carta se pinta en el edge en cada petición, así que cambia sola a medianoche (la caché es de 15 s + 60 s de revalidación).
  `/menu?dia=N` (1 = lunes) fuerza otro día para revisar la carta de ese día; cualquier otro valor se ignora.
- **Qué filtra:** los platos de la carta, la lista de la ventana de alérgenos y los datos estructurados (`schema.org/Menu`). **Una
  sección sin platos ese día desaparece** (cabecera incluida) y reaparece sola cuando vuelve a tener. Oculto (`available:false`) y
  archivado no salen nunca.
- **Qué NO filtra, a propósito:** la cifra de dumplings de la home y de la meta description de `/menu` (`dumplingsDisponibles`): la home
  es estática y no puede cambiar de número según el día. Cuenta un dumpling aunque hoy no toque. `/menu.json` sigue siendo la carta
  entera (con `dias`).
- **Validación:** el panel no deja guardar un plato sin ningún día marcado (botones desactivados y aviso, como con la colaboración) y
  `functions/api/menu.js` lo rechaza igualmente (`validarDias`). Un `dias` roto o vacío ya guardado cuenta como «todos»: ante la duda el
  plato se ve.

### Infraestructura en Cloudflare (proyecto `webdumdum`, entorno Production)

- **KV** `dumdum-menu`, binding **`MENU`**: la carta viva (clave `current`,
  con `updated` en formato `AAAA-MM-DD`, que fecha `/menu` en el sitemap).
- **R2** `dumdum-fotos`, binding **`PHOTOS`**: fotos de platos subidas desde el
  panel, servidas por `functions/img/menu/[[path]].js`.
  El panel las redimensiona en el navegador antes de subirlas (principal de
  hasta 1200 px y variantes de 480 y 800, JPEG, sin librerías) y la carta usa
  el `srcset`. El nombre lleva el ancho (`<plato>-<ts>-1200.jpg`): así se
  distinguen de las subidas antes (sin variantes). Convención en
  `src/html/fotos-r2.mjs`; si cambian `ANCHOS`, cambiarlos también en el script
  de `panel/index.html`.
- **Access** (Zero Trust): aplicación self-hosted sobre `dum-dum.es/panel` y
  `dum-dum.es/api`, política Allow por email. Protege el panel y `functions/api/*`.
- Los previews (`*.pages.dev`) no tienen KV: sirven la copia del repo.

## Avisos (botón flotante con tarjeta)

Botón redondo de 44 px abajo a la izquierda (a 16 px del borde en móvil y sobre el margen de la web, `--gutter`,
en desktop), con el favicon como foto, aro verde y el número de avisos, que se abre en una tarjeta 9:16 (como una story) con una
imagen o un vídeo y un botón. Los avisos activos salen en **todas las páginas** (ES y EN), sin elegir dónde;
sin avisos activos no se pinta nada. La isla es `src/islas/por-cierto.js`; los avisos se editan en la pestaña
«Avisos» de `panel/` y se guardan en la **misma KV** que la carta (binding `MENU`), clave `por-cierto`:

- `functions/api/banners.js` (tras Access): `GET` devuelve todo y `POST` valida y guarda. La validación está
  en `functions/_lib/avisos.js`: reconstruye cada campo, solo admite archivos de `/img/menu/` y rutas
  internas, y rechaza un aviso activo al que le falte imagen, texto o destino.
- `functions/por-cierto.json.js` (público): solo los avisos activos, sin nombre ni fechas, con la misma
  caché corta que la carta. La web lo pide en cada página; si no hay KV o está vacío devuelve `{avisos:[]}`.
- `functions/api/upload.js` con `kind=aviso`: imagen 9:16 (JPEG ya recortado por el panel) o vídeo
  (MP4/WebM/MOV, hasta 10 MB) con su `poster` (primer fotograma).
  Todo va a R2 (`aviso-<ts>[-poster].<ext>`) y se sirve desde `/img/menu/`, que atiende `Range` (206)
  porque Safari lo exige para reproducir vídeo.
- **Carga en diferido.** Ni el JS ni el CSS de los avisos van en los bundles principales. En
  `islas.js` solo hay un cargador (`islas/avisos-carga.js`): espera a `load` y a que el navegador esté libre,
  lee `/por-cierto.json` y, **solo si hay algún aviso activo**, baja `assets/avisos.<hash>.css` y después
  `assets/avisos.<hash>.js` (esbuild los construye aparte en `build.mjs`, antes que las islas, que llevan
  sus rutas con hash por `define`). Sin avisos la web solo hace esa petición al JSON. El botón no sale antes
  de los 2 s de la visita. El CSS (`src/styles-avisos.css`) se carga después de `styles.css` y usa su base `.fab`/`.btn`.
- La imagen o el vídeo grandes no se piden hasta abrir la tarjeta (la visible y la siguiente); el botón solo
  carga la foto de perfil (el favicon).
- Con varios avisos activos en la página, la tarjeta se comporta como las **stories de Instagram**:
  barritas de progreso a todo lo ancho arriba y, debajo, la cabecera (foto y «dumdum.plings», que lleva a
  nuestro Instagram, a la izquierda; altavoz y ✕ a la derecha), avance solo (5 s por imagen; el vídeo, lo que dure y sin
  bucle), toque a la derecha = siguiente y en el primer tercio = anterior (en la primera la reinicia; al
  acabar la última se cierra), mantener pulsado = pausa y esconde barras y cabecera, y empujar la tarjeta con el dedo
  en cualquier dirección = cierra: sigue al dedo y, si se la aparta ≥ 90 px o se la lanza a más de 0,5 px/ms,
  sale volando por ese lado y vuelve el botón redondo; si no, regresa (`expulsar()` en `por-cierto.js`).
  Empieza siempre por la primera al abrir. Se pausa con la pestaña oculta y con el foco del teclado en el
  botón o la ✕; con «reducir movimiento» no hay avance automático. Con un solo aviso no hay barras ni
  avance. Las constantes del gesto están al principio de `por-cierto.js`.
- **Sonido:** los vídeos suenan (la tarjeta se abre con un toque, así que el navegador lo permite) y, si algún
  aviso es un vídeo, la tarjeta lleva un altavoz a la izquierda de la ✕ para silenciarlos (se recuerda en
  `sessionStorage`). El `play()` cae dentro del toque que abre la tarjeta, que es lo que exige Safari. Si el
  navegador lo rechaza (`NotAllowedError`, p. ej. el avance automático en iOS), el vídeo sigue mudo y el
  altavoz lo muestra tachado: un toque en él lo activa.
- **Botón de la tarjeta («de una»):** si lleva a otra página no hay animación de cierre (la tarjeta se queda
  como está hasta que cambia la página, sin enseñar el botón redondo en medio); si abre un modal o salta a un
  ancla de la misma página, se esconde de golpe. **Vídeos:** `preload="auto"` y, al cerrar la tarjeta, vuelven al
  primer fotograma sin descargarse de nuevo: reabrir arranca al instante.
- **Entre páginas:** la foto de perfil y el póster (o la imagen) del primer aviso se bajan junto con el CSS/JS de
  avisos, y el botón no sale hasta que la foto está decodificada (nada de círculo vacío). El fondo de la
  tarjeta es negro (`--black`) mientras carga, nunca gris. Tras ver un vídeo hasta poder reproducirlo entero
  se guarda en la **Cache API** (`dumdum-avisos`); en las siguientes páginas y visitas se reproduce desde ahí,
  sin red y también en Safari. Se borran los guardados que ya no son avisos activos. El botón sale a los 2 s
  de la primera página de la visita (con rebote). **En las demás páginas está puesto de entrada, como «Pide ya»**:
  los avisos pintados se guardan en `sessionStorage` y `avisos-carga.js` los lanza en cuanto carga el script
  (sin esperar a `load` ni al JSON; el CSS y el JS de avisos salen de caché), sin fundido ni rebote. El JSON se
  consulta después solo para comprobar que siguen activos: si ya no queda ninguno, se retira el botón y la
  tarjeta (`window.dumdumAvisosQuitar`); si solo cambió algo, se ve en la página siguiente.

## Idiomas

ES y EN son **rutas distintas** (`/menu` y `/en/menu`) con `hreflang` cruzado. El
selector es un enlace; al pulsarlo guarda la preferencia en `localStorage`
(`dumdum.lang`) y el script de cabecera lleva a cada uno a su versión al
aterrizar. Sin preferencia guardada manda la URL (enlaces compartidos,
rastreadores).

## Fotos

Las fotos de los locales (`img/chamberi`, `img/espacio`) tienen variantes de 480 y
800 px generadas con `python3 dev/fotos-variantes.py` (Pillow) y guardadas en el
repo; `imagenes.mjs` monta el `srcset`. Si una carpeta con variantes tiene una foto
nueva sin procesar, el build aborta. Las demás fotos se sirven tal cual.

## `_redirects`: solo redirecciones reales

**NO añadir reglas `/ruta → /ruta.html 200` ni un catch-all `/* → /404.html 404`.**
Cloudflare Pages ya sirve las URLs limpias desde los `.html` de `dist/` y usa
`404.html` automáticamente para lo inexistente. Un rewrite `/menu → /menu.html`
provocó un **bucle infinito** (`ERR_TOO_MANY_REDIRECTS`): Cloudflare redirige
`/menu.html → /menu` por su cuenta y el rewrite lo devolvía a `/menu.html`.

El `_redirects` generado solo contiene: el 301 de `/menu_eng`, los de `/embed`
(soft-404 histórico) y la normalización de barra final.

> No hay `_redirects` ni `_headers` en la raíz del repo: Cloudflare solo lee
> `dist/`, y los únicos válidos los genera `build.mjs`.

## Fuentes

Webfonts:
- **Helvetica Neue**, alojada en `fonts/` con el nombre de familia propio
  `"Helvetica Neue Web"` para que ningún dispositivo use la del sistema. Solo los
  estilos que usa la web: Roman (400), Italic (400), Medium (500) y Bold (600 y
  700; no existe semibold), recortadas a Latín (~12–15 kB cada una). Medium, Bold
  y Roman se precargan en `plantilla.mjs`. Si se añade un peso o estilo, hay que
  añadir su archivo y su `@font-face`: si no, el navegador lo sintetiza.
  Para regenerarlas, sobre `HelveticaNeue.ttc`: `pyftsubset --font-number=N
  --unicodes=U+0020-007E,U+00A0-017F,U+2010-2027,U+2030,U+2039-203A,U+20AC,U+2122,U+2212,U+2248,U+2264-2265
  --layout-features=kern,liga,tnum,pnum,lnum,case --flavor=woff2 --no-hinting`
  (caras 0, 2, 10 y 1 del `.ttc`). Flechas, ★, ✕ y emojis no existen en
  Helvetica Neue: salen de la fuente de reserva, como siempre.
- **JetBrains Mono**, alojada en `fonts/JetBrainsMono-Variable.woff2` (variable, pesos
  400–600, solo Latín, ~31 kB): topbar, estado del local y metadatos. Es el mismo
  archivo que servía Google Fonts. No se precarga a propósito: medido con móvil
  estrangulado, el preload de 31 kB compite con el CSS y retrasa el FCP ~180 ms.
- **Oswald**, alojada en `fonts/Oswald-Variable.woff2` (variable, 400–700, solo Latín,
  ~21 kB): solo la usa `/taller-team-building`. El `@font-face` está en el CSS común,
  pero el navegador solo descarga la fuente en las páginas que la pintan. Tampoco se
  precarga. Ya no se pide nada a Google Fonts.
- **Mastone Outline** y **SF Compact Bold**, recortadas: solo el logo de la home.
Hubo un kit de Adobe Typekit que se retiró: ninguna regla usaba sus familias y
costaba dos orígenes render-blocking. No reintroducir sin comprobar que se usa.

## Embeds de terceros

Los iframes de YouTube, Instagram y Google Maps llevan `data-cookieconsent="ignore"`:
el bloqueo automático de Cookiebot vaciaría su `src` hasta el consentimiento (la
web siempre los ha cargado sin esperar; si algún día se quiere cumplir a
rajatabla, es una decisión de negocio). Los vídeos de Universo van como
miniatura + play y solo incrustan el reproductor al pulsar.
