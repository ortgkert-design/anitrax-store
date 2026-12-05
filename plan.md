# Plan de integración Free Fire Community — ANITRAX STORE

## Implementación

La aplicación conservará TanStack Start, Supabase, autenticación, pedidos, POINTS, WALLET, PAY y la identidad visual actual. La consulta de Free Fire se implementará como módulo backend en `src/lib/freefire/freefire.client.ts` y server functions autenticadas o de pre-registro en `src/lib/freefire/freefire.functions.ts`. El backend leerá únicamente `FFC_API_KEY`, llamará a `https://developers.freefirecommunity.com/api/v1` con `x-api-key` y `AnitraxStore/1.0 (+https://anitrax.store)`, aplicará validación de UID/región, timeout, traducción segura de errores, caché temporal y límite por usuario.

En el registro se eliminará el campo editable de nombre de usuario. La persona introducirá su LD, región y datos de cuenta; el backend consultará `/info`, y solo tras obtener un `basicInfo.nickname` real se habilitará el alta. El nickname devuelto se enviará como `username` y se conservarán el UID, región, nickname y fecha de verificación en el perfil. Las cuentas históricas seguirán funcionando aunque no tengan región o nickname verificado.

El checkout conservará su RPC existente, pero la validación nueva se realizará antes de comprar y volverá a comprobarse server-side en la función de pedido. La ruta `/free-fire` mostrará `/info`, `/stats`, `/bancheck`, `/wishlist`, `/guild`, `/craftland` e `/image` mediante acciones explícitas, renderizando solo campos presentes en la respuesta real. El perfil mostrará el nombre personal, username/nickname real, UID, región, fecha y estado de verificación con una composición visual más clara y coherente con ANITRAX.

## Estructura y diseño

- `src/lib/freefire/freefire.client.ts`: cliente backend, validación, caché, límites y traducción de respuestas.
- `src/lib/freefire/freefire.functions.ts`: server functions de consulta y administración sin secretos en respuestas.
- `src/routes/_authenticated.free-fire.tsx`: sección `CONSULTA FREE FIRE` y tarjetas de datos reales.
- `src/routes/_authenticated.perfil.tsx`: identidad verificada y edición del LD mediante una nueva consulta server-side.
- `src/routes/auth.tsx`: alta con LD/región y nickname autocompletado desde `/info`.
- `src/lib/store.functions.ts`: persistencia de perfil y revalidación de pedido sin sustituir RPC existentes.
- `supabase/migrations/*`: columnas opcionales de identidad Free Fire y validaciones compatibles con datos históricos.

### Diseño

- **Estilo elegido:** cyber-store editorial, oscuro y enfocado en datos de cuenta, con acentos rojos ANITRAX y paneles tipo consola limpia.
- **Principios:** identidad verificada visible, jerarquía móvil, datos reales antes que decoración y estados de conexión comprensibles.
- **Color:** rojo de marca para acciones y estados confirmados; superficies oscuras para separar identidad, consulta y estadísticas.
- **Layout:** cabecera de identidad a la izquierda en escritorio y apilada en móvil; datos en tarjetas asimétricas, no una cuadrícula genérica centrada.
- **Elementos:** sello `VERIFICADO`, monoespaciado para UID/código, avatar solo si la API entrega URL o ID utilizable.
- **Interacción:** consulta solo al enviar o actualizar; ningún polling automático; estados de carga y error explícitos.
- **Tipografía:** se mantienen las tipografías y clases existentes; títulos compactos de marca y datos con `font-mono`.
- **Voz:** “Identidad Free Fire verificada” y “Consulta los datos actuales de tu cuenta”.
- **Esencia:** una tienda gamer que conecta cada compra con la cuenta real del jugador.
