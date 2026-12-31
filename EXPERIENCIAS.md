# Experiencias · revisión de la web

## Carta y web oficial en borrador

En Pages la sección queda oculta por defecto. El modo `XP_VISIBILITY=draft` bloquea incluso una configuración previa de Sandbox y también se puede ensayar en local. El build omite las páginas de Experiencias en ambos idiomas, la navegación, el enlace de Eventos, las entradas SEO y del sitemap, los recursos de compra y las redirecciones de la sección. La Carta dinámica usa la misma lista de rutas. Conservar las páginas de grupos y empresas. Ningún ajuste de la vista privada publica la sección.

En la copia aislada de `/panel/`, **Experiencias** aparece junto a **Carta** y **Avisos** cuando el servicio privado confirma la sesión. También se puede entrar por `/panel/#experiencias`. Guardar una ficha conserva su versión como borrador. **Vista previa** enseña la ficha en el editor. **Ver web privada** abre la copia protegida en otra pestaña con su propio control de acceso. Para comprobar un cambio en esa copia, guardarlo y elegir **Vista previa privada** tanto en la sección como en la ficha. Para reservarlo al editor, elegir **Borrador · solo editor**.

### Contrato del ensayo aislado

- Compilar con `CF_PAGES=1` y `XP_VISIBILITY=draft`. Ejecutar `node scripts/check-experiencias.mjs draft` y `node --test tests/*.test.mjs` con el mismo entorno. Probar también el valor por defecto de Pages sin variables de Experiencias. No distribuir la salida local de Sandbox.
- Proteger `/panel/*` y `/api/*` con Access. En ejecución, el adaptador de borradores necesita `XP_VISIBILITY=draft`, el origen HTTPS exacto `XP_DRAFT_ORIGIN`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, los correos permitidos en `XP_EDITOR_EMAILS` y el enlace interno `XP_DRAFT_SERVICE`. Sin configuración o sin permiso, la pestaña queda oculta. No configurar Sandbox ni credenciales comerciales en este ensayo.
- El servicio comprueba de nuevo la identidad y solo admite configuración, edición de borradores, visibilidad privada y medios. La URL interna `panel-drafts.invalid` solo identifica el tráfico del enlace, sin ruta DNS. Las fotos de borradores pasan por el panel autenticado y nunca por el almacén público. La pestaña lee platos de la copia de Carta sin guardarlos allí.
- Comprobar en una sesión nueva que las cuatro rutas, sus enlaces directos y los medios privados siguen cerrados después de guardar. Para retirar la pestaña basta con desconectar el enlace de pruebas y recargar el panel. Mantener el modo borrador y conservar las versiones. La apertura pública exige otro cambio y autorización.

## Revisar Experiencias en privado

### Auditoría del 30 de diciembre de 2026

La vista de revisión reserva espacio a su barra para que no cubra la ficha. Cada botón de taller tiene un nombre accesible distinto. La portada muestra precio y duración antes del párrafo largo. En el detalle móvil hay un resumen al inicio y un acceso que lleva el foco al panel de simulación. Estos cambios de presentación se limitan a `scripts/revision`.

En un ensayo con dos fichas, a 1366 × 900 los botones pasaron de comenzar a 1008 px a hacerlo a 775 px. A 390 × 844 el resumen de precio del primer detalle comienza a 465 px. Comprobar de nuevo al cambiar textos o fotos. Probar teclado, regreso al listado, cambios de idioma y anchos de 320, 390, 768, 1024, 1366 y 1440 px. Un botón de reserva de mesa no debe inducir a pensar que reserva una plaza.

El panel privado puede recibir avisos de la última versión guardada. No publican, certifican ni bloquean cambios. Al importar un plato, el editor conserva los desplegables abiertos aunque la selección se haga antes de que el navegador notifique su apertura.

**Antes del lanzamiento** validar en el alojamiento aislado el artefacto informativo por separado. Revisar la cabecera, el acceso a Eventos, la portada, la ficha, los grupos y el enlace de consulta en español e inglés. Verificar que la vista informativa no utiliza API de compra, SDK de pago, textos internos ni controles de revisión. Probar la reversión al artefacto anterior. No trasladar la salida privada a la web pública.

### Uso del editor

En la copia protegida, **Editar talleres** abre la pestaña **Experiencias** junto a Carta y Avisos. **Guardar borrador** conserva otra versión. **Ver web privada** abre el resultado en su contexto. Volver a cargar la página para ver los últimos cambios guardados.

- **Sección Experiencias** controla la sección entera. **Visibilidad de esta ficha** controla un taller. Una ficha nueva empieza en **Borrador · solo editor**.
- Seleccionar **Vista previa privada** en ambos controles para ver el taller y simular el total. **Próximamente · privado** muestra la ficha sin simulación. **Oculto** la retira también de su enlace directo. Estos controles solo afectan a la copia protegida.
- **Publicado** está bloqueado. La prueba de plazas solo calcula un precio en el navegador. En esta revisión no se solicitan datos de clientes, se guardan reservas ni se contacta con pasarelas de pago.

El generador independiente `scripts/revision/build.mjs` necesita una compilación informativa. Ejecutar `node build.mjs` con `XP_INFORMATION_ONLY=1`, sin `CF_PAGES`, `XP_VISIBILITY` ni variables de vista previa. Después, ejecutar `node scripts/revision/build.mjs <directorio-nuevo-fuera-del-repo>`. El manifiesto de `scripts/revision/assets.mjs` combina esa salida con los recursos gráficos y fuentes del mismo build. Evitar cualquier archivo adicional en la carpeta de salida. Recompilar en modo borrador tras crear la copia protegida.

Esta salida exige un servidor de revisión que autentique **todas** las rutas antes de servir archivos. No subirla a Pages, a una carpeta pública ni a la web habitual. El servidor entrega la copia de Carta en lectura, rechaza la publicación y limita las escrituras al catálogo de revisión. La copia de este PC y la compartida guardan sus propias versiones.

## Experiencias en la copia local del editor de Carta

El entorno de borradores abre directamente la pestaña **Experiencias** junto a Carta y Avisos. Identificarlo por **Borradores locales** y **Solo en este PC**. Carta permite consultar una copia e importar platos sin editar el original. Avisos se mantiene desconectado.

- El punto de entrada local es `scripts/experiencias-privado.mjs`. Queda fuera de `dist`. El instalador local lo sirve como `/panel/privado.js` en una copia de la plantilla del panel, sin los scripts de edición en línea. El panel habitual conserva su comportamiento.
- El editor exige que el modo privado coincida con la respuesta del catálogo. La única escritura de fichas es **Guardar borrador**. **Vista previa**, **Duplicar** y **Versiones** funcionan sin publicar. **Crear copia local** incluye todas las versiones guardadas y sus medios. El almacenamiento y la autorización de operaciones corresponden al servidor local.
- Probar en un catálogo de ensayo. Cambiar de pestaña sin perder los textos, guardar con foto y plato, cerrar el servidor y volver a abrir. Verificar que se conserva la ficha, que la vista previa no ofrece compra y que no existe un control para publicar. No adjuntar fichas ni imágenes de trabajo a la PR.

## Ensayo informativo y reversión

La compilación informativa local genera una página en español e inglés. La persona interesada puede abrir su propio correo con un asunto predefinido. No hay alta, lista de espera, reserva ni envío automático. El taller individual no incluye el módulo de pago, el SDK de Square ni scripts de medición. La ruta de talleres privados se mantiene independiente.

Para comprobar la versión informativa en local, establecer `XP_INFORMATION_ONLY=1` al compilar y al ejecutar las pruebas. Usar la misma variable en ejecución para cerrar la API. Repetir después sin la variable para probar la compra local de Sandbox. Cada compilación sustituye el directorio de salida anterior.

1. Comprobar `/experiencias`, `/experiencias/talleres` y ambas rutas bajo `/en`. Verificar el idioma, el enlace de consulta y el acceso a grupos privados.
2. Confirmar que no hay un archivo `talleres.*.js` en los recursos informativos, ni peticiones de disponibilidad o pago en la página individual. Sin configuración de pruebas, las seis operaciones devuelven 404.
3. Si falla el lanzamiento informativo, recuperar la última compilación aprobada de la web. No se requiere modificar la base de datos. El modo informativo está previsto para antes de abrir ventas.
4. Si ya hay reservas, mantener las rutas de compra y los enlaces privados. Pausar primero las nuevas ventas desde el servicio, verificar que se pueden consultar y cancelar las reservas anteriores y completar los reembolsos. No sustituir el checkout por la página informativa mientras haya enlaces activos.

## Revisión de la compra de prueba

Comprobar el calendario a 320, 390, 768, 1024 y 1440 px. Cada opción muestra día, turno, hora de Madrid, tarifa y plazas. Con una plaza aparece «Última plaza» y sin disponibilidad se desactiva la opción. Verificar los dos idiomas. En móvil la fotografía deja sitio al formulario al elegir fecha. El selector limita la suma de adultos y niños y anuncia el importe con IVA. El servidor vuelve a validar el aforo y el precio.

Tras el pago simulado, descargar la cita y comprobar su hora, ubicación y ausencia de datos de contacto o del enlace privado. Es una copia local que no se actualiza al cancelar. La descarga deja de ofrecerse al solicitar cancelación y al devolver. Probar también rechazo, bloqueo vencido, pérdida de conexión y regreso a las fechas. La ficha informativa conserva la consulta por correo y el acceso independiente a grupos privados.

## Desarrollo aislado

### Panel de Experiencias

En el panel de pruebas, **Experiencias** permite crear y duplicar fichas, copiar platos de la carta, editar el programa y el menú, ordenar fotos, probar mensajes y recuperar versiones. **Guardar borrador** no cambia la publicación. **Vista previa** alterna idioma y ancho. **Publicar** permite elegir estado y convocatorias. Las sesiones con reservas quedan protegidas. Al cambiar una tarifa se conserva la de las fechas anteriores salvo que se elija explícitamente aplicar el cambio a fechas elegibles.

El catálogo de pruebas solo se carga desde la portada y la página de talleres en modo de compra aislado. La compilación informativa mantiene el contenido estático y la consulta por correo. Las fichas visibles sin convocatorias elegibles no abren ventas. Los cambios de carta posteriores no modifican las copias ya creadas. La gestión de espera y bonos se limita a consultas por correo. El editor utiliza un catálogo independiente del almacenamiento de Carta y Avisos.

Para el ensayo local, el servidor privado de pruebas sirve una copia del panel y gestiona su autorización. La API de compra solo admite las seis operaciones existentes. Para una vista previa remota independiente, los adaptadores `/api/xp-editor` y `/api/xp-media` exigen el origen exacto de la vista, el modo de Sandbox, Access verificado y una lista de correos autorizados en `XP_EDITOR_EMAILS`. El servidor necesita `XP_EDITOR_BRIDGE`, distinto de las claves de compra y administración. No poner esas variables en JavaScript ni en el repositorio. La subida opcional requiere un almacén independiente `XP_PREVIEW_PHOTOS`. Si falta, la subida queda desactivada. Nunca reutilizar datos ni recursos de producción para un ensayo.

Se admiten imágenes JPEG, PNG y WebP y vídeos MP4 o WebM de hasta 8 MB en la galería. Usar material de prueba apto para visualizarse por URL. Las rutas de medios no son privadas. La ficha admite hasta 64 KiB por operación, 10 medios, 40 actividades y 60 platos. No cargar datos personales. No se ha configurado ni desplegado ninguna vista remota en esta revisión.

Ejecutar la comprobación sobre la compilación que se va a revisar. El comando lee `dist` y, en modo borrador, también el sitemap generado. Si se omite el modo, exige la versión oculta.

| Compilación local | Comprobación tras ejecutar `node build.mjs` |
| --- | --- |
| Oculta, con `XP_VISIBILITY=draft` | `node scripts/check-experiencias.mjs draft` |
| Informativa, con `XP_INFORMATION_ONLY=1` | `node scripts/check-experiencias.mjs info` |
| Compra de pruebas, sin variables de Pages ni modo informativo | `node scripts/check-experiencias.mjs sandbox` |

El modo de compra verifica también el nombre y el contenido del paquete de tarjeta. Un resultado correcto solo acredita los archivos locales. Antes de publicar hay que verificar los recursos, la caché y TLS en el destino autorizado.

Al iniciar el bloqueo, la web transmite el idioma de la ficha (`es` o `en`). Se conserva durante el reintento. El cambio posterior de idioma del enlace privado respeta la selección original de la reserva. El buzón de ensayo está separado de la web. No se incluyen endpoints de correo ni credenciales de envío en la compra. Para ensayar, usar únicamente contactos ficticios con dominio `@example.invalid`.

Ejecutar `npm ci`, `node build.mjs` y `node --test tests/*.test.mjs`. Un servidor estático sirve para revisar la portada y la indisponibilidad de las fechas. Para probar la compra se necesita además la Pages Function y el servicio de pruebas conectado a una base desechable.

Configurar solo en el servidor aislado, sin publicar valores en el repositorio ni en el HTML generado.

| Variable | Uso |
| --- | --- |
| XP_VISIBILITY | `draft` bloquea la compra y oculta la sección. Cualquier otro valor no vacío también la oculta y desactiva el adaptador privado. |
| XP_INFORMATION_ONLY | Con valor 1, bloquea la API. En local genera la vista informativa si no hay `XP_VISIBILITY`. En Pages mantiene la sección oculta. |
| XP_SANDBOX_PREVIEW | Solo para una vista previa aislada, con valor 1 al compilar y ejecutar. En Pages la URL de compilación CF_PAGES_URL debe coincidir exactamente con XP_PREVIEW_ORIGIN. |
| XP_PREVIEW_ORIGIN | Origen exacto sin barra final, incluido el puerto local |
| XP_SANDBOX_URL | Origen del servicio de pruebas, sin ruta |
| XP_ANON_JWT | JWT anónimo del entorno de prueba |
| XP_WEB_BRIDGE | Clave aleatoria de servidor limitada a las seis operaciones de compra |

Las peticiones usan JSON, POST y el mismo origen. Los dominios comerciales están bloqueados. No configurar secretos de forma global para todas las ramas de vista previa. El token de Square y las claves de administración permanecen fuera de Pages. Los avisos firmados se gestionan por separado.

## Ensayo conjunto local

Compilar la web y arrancar el entorno de integración desde el proyecto de administración. El servidor de pruebas inyecta la configuración en tiempo de ejecución. En local, el destino también debe ser local. No configurar variables en Pages ni iniciar un despliegue. El simulador permite aprobar y rechazar la operación sin datos de tarjeta.

Comprobar el flujo en ambos idiomas. Si se pierde la respuesta del bloqueo, pulsar «Actualizar estado» para recuperar la misma reserva. Abrir la reserva en dos pestañas, pagar en una y pulsar «Liberar plazas» en la otra. Debe seguir confirmada y conservar el mismo enlace privado. Solicitar la cancelación, devolver desde Agenda y volver a consultar el estado.

## Prueba manual con Square Sandbox en un entorno separado

1. Revisar la navegación en móvil y escritorio en ES y EN. Comprobar el enlace de Evento privado y el de plazas.
2. Probar sin servidor, con sesión agotada y con el último cupo. Liberar y volver a consultar.
3. Reservar con datos ficticios. Usar solo tarjetas de prueba de Square. Comprobar que se ve el desafío y que el importe coincide con la reserva. Si se pierde la respuesta, consultar el estado antes de reintentar.
4. Cambiar de idioma desde la confirmación, comprobar la misma reserva y solicitar la cancelación. No compartir el enlace privado ni capturarlo en analítica.
5. Tramitar la devolución desde administración. Verificar el estado reembolsado, el importe neto, la disponibilidad y el rechazo de otra tarjeta. Comprobar que no hay botones de cartera.
6. Antes de publicar, revisar protección contra abuso, privacidad de datos de contacto y alergias, condiciones de cancelación, contenidos y configuración del entorno. Esta rama no habilita cobros reales.
