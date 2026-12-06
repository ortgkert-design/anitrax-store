# Revisión técnica de Central One

**Fecha de revisión:** 2026-12-06  
**Proyecto:** ANITRAX STORE  
**Estado:** lectura, consulta administrativa y preparación técnica; compras automáticas de Central One permanecen desactivadas.

## Fuentes revisadas

La documentación técnica proporcionada por el usuario confirma el contrato de la API y se descargó desde Drive para revisión local. También se revisó el documento de integración del portal.

- [Documento de integración de Central One](https://drive.google.com/file/d/1YEAJ51hLlblejzAhFyzNQw_0N-Xdvh5F/view?usp=drivesdk) [1]
- [Documentación de la API de Central One](https://drive.google.com/file/d/1M-aLo0IMBXscI3mHsS8NeSv20OxW_-h_/view?usp=drivesdk) [2]

## Contrato confirmado

La API es servidor a servidor y usa `https://portal.centraloneglobal.com/api/v1` como base. La autenticación es `Authorization: Bearer <CENTRAL_ONE_API_KEY>`. La llave debe conservarse únicamente en el servidor. Los permisos están separados: `catalog:read`, `balance:read`, `orders:read`, `orders:write` y `codes:read`.

Las rutas relevantes son:

- `GET /health`, sin llave, para disponibilidad.
- `GET /ping`, autenticada, para comprobar la llave.
- `GET /catalog?lang=es`, para leer el catálogo habilitado y el precio del revendedor.
- `GET /balance`, para consultar `available_balance`, `held_balance`, `total_balance` y `currency`.
- `POST /player/validate`, sin cobro ni reserva, con `product_id` y `target_payload`.
- `POST /orders`, con `Idempotency-Key` obligatoria.
- `GET /orders/{id}`, para consultar el estado.

`product_id` del catálogo es el mismo identificador que se envía como `items[].catalog_item_id` al crear el pedido. Los nombres y SKU son datos de presentación o referencia; no se deben usar para inventar identificadores.

El catálogo entrega `product_family_id`, `product_family_name`, `category`, `product_type`, `region`, `reseller_price`, `requires_target`, `target_fields`, `target_schema`, `status`, `in_stock` y `available_stock`. Los precios llegan como texto con cuatro decimales. La tienda debe decidir disponibilidad usando `in_stock`; `available_stock: null` significa que no hay una cantidad informada, no que el producto esté agotado.

Para los productos que requieren cuenta, los campos obligatorios deben tomarse de `target_fields` y `target_schema`. En el caso actualmente preparado por ANITRAX, el payload contiene `player_id`. La validación debe ejecutarse en el servidor y su estado `unverified` no debe tratarse como una cuenta inexistente.

La creación de pedidos exige una llave de idempotencia de 8 a 255 caracteres con caracteres `A-Z`, `a-z`, `0-9`, `_` o `-`. Un reintento de la misma compra debe reutilizar la misma llave; una compra distinta debe usar una llave nueva. Central One calcula el precio en vivo y admite `expected_unit_price` como techo: si el precio aumentó responde `409 price_changed` sin cobrar.

La respuesta de creación usa `order.id`, `order.reference_code`, `order.status`, `order.total_sale_amount` y `order.currency`. Los estados principales son `created`, `confirmed`, `processing`, `completed`, `partially_completed`, `failed` y `cancelled`. Una entrega en proceso no debe volver a crearse. `failed` libera la retención y `completed` confirma el cobro.

## Diferencias encontradas y correcciones

El adaptador existente ya coincidía con la base URL, Bearer, rutas principales, consulta en español, validación server-only, campos del catálogo, `expected_unit_price`, nota e idempotencia. Se corrigió el tipo interno de los elementos del pedido para reflejar el contrato real: `quantity` es un entero general y `target_payload` es opcional y extensible, aunque la implementación actual sigue enviando exactamente `player_id` para recargas directas.

También se añadió una comprobación explícita de que la llave de idempotencia generada por ANITRAX cumple el rango de longitud documentado. La llave se deriva del identificador persistente de la entrega, por lo que los reintentos de la misma entrega conservan la misma llave.

No se encontraron motivos para cambiar la base URL, el método de autenticación ni el formato de `catalog_item_id`. No se inventaron SKUs ni `product_id` de Central One.

## Riesgos operativos confirmados

La documentación indica expresamente que Central One **no tiene sandbox**: cualquier `POST /orders` consume saldo real. Por ello, este trabajo no ejecutó pedidos, validaciones que consuman saldo ni pruebas de compra. La consulta de catálogo y balance son lecturas, pero el catálogo no debe consultarse en cada visita: la documentación recomienda guardar una copia y actualizarla periódicamente.

La lista de IP permitidas puede bloquear una llave desde Vercel si se activa y la IP de salida no es fija. La llave actual debe permanecer sin exponerse y debe configurarse con el alcance mínimo necesario. `orders:write` solo debe habilitarse cuando el usuario autorice expresamente la activación de Central One.

Central One no ofrece endpoint de cancelación o reembolso. La integración debe mostrar pedidos en proceso y conservar el estado persistente de la cola de entregas. Los webhooks son opcionales y requieren verificación de firma, deduplicación por `event_id` y control del mayor `sequence`; GET `/orders/{id}` permanece como fuente de respaldo.

## Estado de ANITRAX STORE

- Hexz continúa limitado al Pase Booyah y ya está autorizado/activo según la configuración existente.
- Central One queda limitado a productos Free Fire de fragmentos de arma EVO, diamantes y Pase de nivel.
- Los mapeos de Central One todavía no se activan.
- `CENTRAL_ONE_AUTO_PURCHASE_ENABLED` debe permanecer distinto de `true` hasta que el usuario revise los productos reales y autorice expresamente las compras.
- PAY, POINTS, WALLET y el checkout siguen separados; este informe no cambia esos flujos.

## Próximo paso seguro

Usar la función administrativa server-only para consultar el catálogo real, mostrar únicamente fragmentos de arma EVO, diamantes y Pase de nivel de Free Fire y permitir al administrador seleccionar los productos. Caja EVO, Pase Booyah, Token EVO y cualquier otra categoría quedan fuera de esta política. Después se pueden crear los productos locales de fragmentos que falten y guardar mapeos con los `product_id` reales, inicialmente inactivos. Ninguna de esas acciones debe llamar a `POST /orders`.

## Referencias

[1]: https://drive.google.com/file/d/1YEAJ51hLlblejzAhFyzNQw_0N-Xdvh5F/view?usp=drivesdk "Documento de integración de Central One"
[2]: https://drive.google.com/file/d/1M-aLo0IMBXscI3mHsS8NeSv20OxW_-h_/view?usp=drivesdk "Documentación de la API de Central One"
