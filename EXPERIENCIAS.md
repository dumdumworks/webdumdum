# Experiencias · revisión de la web

La portada /experiencias distingue las plazas individuales del taller privado. /experiencias/talleres carga únicamente su propio módulo y el SDK de tarjeta de Square Sandbox durante el bloqueo de plazas. Ambas rutas existen también bajo /en. Las fechas se muestran en hora de Madrid. La respuesta del servidor determina el precio y las plazas.

## Desarrollo aislado

Ejecutar `npm ci`, `node build.mjs` y `node --test tests/*.test.mjs`. Un servidor estático sirve para revisar la portada y la indisponibilidad de las fechas. Para probar la compra se necesita además la Pages Function y el servicio de pruebas conectado a una base desechable.

Configurar solo en el servidor aislado, sin publicar valores en el repositorio ni en el HTML generado.

| Variable | Uso |
| --- | --- |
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
