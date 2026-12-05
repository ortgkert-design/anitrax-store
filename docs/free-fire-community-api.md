# Free Fire Community API — referencia de integración

Fuente principal: https://docs.freefirecommunity.com/
Portal/documentación: https://developers.freefirecommunity.com/en/docs
Base URL: https://developers.freefirecommunity.com/api/v1

La API expone siete endpoints: `/info`, `/stats`, `/bancheck`, `/wishlist`, `/guild`, `/craftland` y `/image`. `/info`, `/stats`, `/wishlist` y `/guild` usan `region` (`sg`, `ind`, `br`) y `uid`; `/craftland` usa `region` y `code`; `/image` usa `itemID`; `/bancheck` usa `uid` y opcionalmente `lang`.

Las peticiones deben salir del backend con `x-api-key` y un User-Agent propio de al menos 10 caracteres. Para ANITRAX: `AnitraxStore/1.0 (+https://anitrax.store)`. La clave no debe aparecer en el navegador, URLs, HTML, logs ni respuestas públicas. El secreto previsto es `FFC_API_KEY`.

Códigos relevantes: `AUTH_001` clave ausente, `AUTH_002` inválida, `AUTH_003` inactiva, `AUTH_004` expirada, `RATE_001` límite, `QUOTA_001` cuota mensual, `PARAM_001` parámetros inválidos, `RES_001` no encontrado, `SYS_001` interno, `SYS_002` proveedor no disponible, `SYS_003` timeout, `FW_001`–`FW_004` firewall/User-Agent/rate limit. Respetar `Retry-After`.

La documentación indica caché del proveedor: info/stats/guild 5 minutos, bancheck/wishlist 10 minutos, craftland 15 minutos e image 1 hora. `/stats` consume 2 unidades de cuota; los demás endpoints normalmente 1. La API se describe como no afiliada, patrocinada ni aprobada específicamente por Garena.
