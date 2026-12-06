# Contrato verificado de Free Fire Community

Fuentes consultadas el 2026-12-05:

- https://docs.freefirecommunity.com/
- https://developers.freefirecommunity.com/en/docs

La documentación confirma que el servidor es `https://developers.freefirecommunity.com/api/v1`, que la consulta de jugador usa `GET /info` con los parámetros `uid` (5–15 dígitos) y `region`, y que la autenticación recomendada es el encabezado `x-api-key`. La región de consulta `br` cubre BR, US, NA y LATAM; la respuesta puede devolver la región real dentro de `basicInfo.region`, por lo que no debe presentarse automáticamente como Brasil.

La respuesta de `/info` contiene `basicInfo` con `accountId`, `nickname`, `level`, `rank`, `csRank`, `rankingPoints`, `region` y `liked`, además de `clanBasicInfo` con `clanId`, `clanName`, `clanLevel`, `memberNum` y `capacity`. También puede incluir `captainBasicInfo`, `creditScoreInfo`, `diamondCostRes`, `petInfo`, `profileInfo` y `socialInfo`. `profileInfo.avatarId` puede resolverse mediante `GET /image?itemID=<avatarId>`, que devuelve una imagen binaria.

La documentación indica que el User-Agent debe ser descriptivo, de al menos 10 caracteres y no contener identificadores de librerías o bots. La implementación usa `AnitraxStore/1.0 (+https://anitrax.store)`, que cumple esa condición.
