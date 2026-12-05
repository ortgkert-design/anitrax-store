# Contrato verificado de Free Fire Community

Fuentes consultadas el 2026-12-05:

- https://docs.freefirecommunity.com/
- https://developers.freefirecommunity.com/en/docs

La documentación confirma que el servidor es `https://developers.freefirecommunity.com/api/v1`, que la consulta de jugador usa `GET /info` con los parámetros `uid` (5–15 dígitos) y `region`, y que la autenticación recomendada es el encabezado `x-api-key`. Las regiones permitidas son `sg`, `ind` y `br`; `br` cubre BR, US, NA y LATAM.

La respuesta de `/info` contiene `basicInfo` con `accountId`, `nickname`, `level`, `rank`, `csRank`, `rankingPoints`, `region` y `liked`, además de `clanBasicInfo` con `clanId`, `clanName`, `clanLevel`, `memberNum` y `capacity`. También puede incluir `captainBasicInfo`, `creditScoreInfo`, `diamondCostRes`, `petInfo`, `profileInfo` y `socialInfo`.

La documentación indica que el User-Agent debe ser descriptivo, de al menos 10 caracteres y no contener identificadores de librerías o bots. La implementación usa `AnitraxStore/1.0 (+https://anitrax.store)`, que cumple esa condición.
