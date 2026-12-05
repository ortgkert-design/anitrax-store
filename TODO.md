# Entrega — Anitrax Animal Market

- [x] Conservar la identidad visual oscura con acentos rojos, tipografías, fondos, tarjetas, iconografía y estilos capturados del sitio importado.
- [x] Mantener la navegación principal responsive, el menú móvil y los enlaces entre las vistas públicas.
- [x] Mantener la página de inicio con banners, tarjetas de productos destacados, juegos y llamadas a la acción del sitio original.
- [x] Implementar el destino `/juego/free-fire-latam` enlazado por los CTA de Free Fire, con packs, assets capturados y entrada al flujo de compra.
- [x] Mantener el catálogo de productos con búsqueda, categorías, cuadrícula responsive y estados disponibles/agotados.
- [x] Mantener el flujo visual de carrito y la vista de compras.
- [x] Mantener las pantallas visuales de inicio de sesión, registro y recuperación de contraseña.
- [x] Mantener las vistas de perfil y soporte con el mismo lenguaje visual.
- [x] Validar renderizado SSR de las rutas públicas y respuesta HTTP mediante rutas del proyecto y manifiesto `/manus-routes.json`.
- [x] Registrar el proceso de desarrollo gestionado en el puerto 3000 y activar diagnósticos TypeScript/JavaScript/JSON/CSS.
- [x] Verificar compilación de producción y pruebas funcionales existentes.
- [x] El registro acepta LD y región, consulta `/info` desde backend y no muestra un campo editable de nombre de usuario; el username de la cuenta proviene del nickname real devuelto por la API.
- [x] El perfil muestra nombre personal, nickname/usuario Free Fire, LD, región, fecha y estado de verificación; el cambio de LD se revalida desde backend.
- [x] La integración expone desde backend los siete endpoints de Free Fire Community y muestra únicamente campos presentes en respuestas reales.
- [x] La clave `FFC_API_KEY` está en Secrets backend; no aparece en navegador, HTML, almacenamiento, logs ni respuestas públicas. La comprobación dejó cero referencias en `.output/public`.
- [x] Checkout revalida UID/región/nickname server-side antes de crear el pedido y conserva los RPC existentes.
- [x] Existen límites por usuario, caché temporal, timeout, mensajes seguros y respeto de `Retry-After`.
- [x] La integración fue probada con una API key real mediante `/info`: el proveedor devolvió UID `123456789`, región `br`, nickname `chfjdjs` y `basicInfo`.
