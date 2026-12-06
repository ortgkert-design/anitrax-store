# Revisión de la integración Hexz

## Conclusión

La documentación confirma que Hexz sí utiliza un identificador de producto. El catálogo lo entrega como `product_id` y la creación de pedidos lo recibe como `items[].catalog_item_id`. ANITRAX no debe crear ni adivinar ese valor: debe leerlo desde `GET /api/v1/catalog`, mostrarlo en administración y guardarlo en `provider_product_mappings` después de una selección explícita.

No se ejecutó ningún `POST /orders`, no se consumió saldo y `HEXZ_AUTO_PURCHASE_ENABLED` permanece desactivado.

## Verificaciones

- La autenticación puede usar Bearer o la firma HMAC documentada.
- `GET /catalog` es una operación de lectura y devuelve nombre, `product_id`, `family_id`, región, sección, precio, moneda, esquema de destino y existencias.
- El pedido requiere `Idempotency-Key` de 8 a 255 caracteres.
- El cuerpo del pedido usa `catalog_item_id`, `quantity` y `target_payload.player_id`.
- El mensaje fijo de ANITRAX puede enviarse como `gift_message` únicamente cuando el artículo devuelve `accepts_gift_message: true`; la documentación indica que el Pase Booyah lo admite.
- Los precios del catálogo son texto decimal y Hexz calcula el precio vigente al crear el pedido.

## Cambio aplicado

El adaptador ya no solicita únicamente `section=pass`. Ahora consulta `GET /api/v1/catalog?family=free-fire`, porque la documentación contempla cambios de clasificación y el catálogo real debe ser la fuente de verdad. El producto que se utilizará sigue limitado por el filtro local `isBooyahProductName`; los diamantes y fragmentos no se envían a Hexz.

## Fuentes

[1]: https://docs.google.com/document/d/18vb8AL1rJY09v0kxpuxAOKqnl6ndUa-I/edit?usp=drivesdk "Documentación proporcionada de Hexz Distribution API v1"
[2]: https://distribution.hexzrecargas.com/api/v1/catalog "Endpoint de catálogo Hexz"
[3]: https://distribution.hexzrecargas.com/api/v1/orders "Endpoint de pedidos Hexz"
