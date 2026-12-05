## Modo mantenimiento

- [x] Añadir interruptor y mensaje en administración, con logo existente y acceso exclusivo para administradores; queda desactivado inicialmente.
- [x] Comprobar siete destinos bloqueados, acceso administrativo desde el logo y reapertura en navegador; 50/50 pruebas aprobadas, incluidos permisos, pedidos y recargas; retirar rol temporal y guardar cambios.

# ANITRAX STORE

## Free Fire Community API

- [ ] Conectar la API con credenciales seguras y comprobar una consulta real antes de habilitar funciones.
- [ ] Implementar los siete servicios oficiales en un módulo independiente, sin cambiar comercio, cuentas ni finanzas.
- [ ] Añadir consultas de jugadores, estadísticas, clanes, baneos, deseos, Craftland e imágenes al diseño actual.
- [ ] Verificar seguridad, errores y consultas reales en pantalla; habilitar únicamente tras una conexión comprobada.

## Restauración tras el remix (5)

- [x] Diagnosticar la copia nueva: las 23 tablas con 0 filas, 0 cuentas de acceso y los tres disparadores de `auth.users` ausentes; el inicio y el catálogo abren pero muestran "No hay productos en esta selección".
- [x] Guardar en `db/seed.sql` los datos iniciales (ajustes, 4 categorías, 10 productos con sus precios MXN, 4 métodos de pago desactivados y los cuatro módulos FINANCE) y comprobarlos en una transacción deshecha: 1 ajuste, 4 categorías, 10 productos, 4 métodos y 2 módulos activos.
- [x] Aplicar los datos guardados y reconectar `create_customer`, `points_signup_referral` y `assign_owner`; restaurar también las configuraciones de POINTS y WALLET que faltaban en el seed. Catálogo, registro real, perfil y módulos comprobados en pantalla; 39/39 pruebas aprobadas.
- [x] Dejar la subida de imágenes al propietario: indicó que las subirá manualmente; no cargar imágenes en esta restauración.

## Cierre y verificación de WALLET

- [x] Reescribir las pruebas automáticas de WALLET sin ampliar permisos: 17 aprobadas, con funciones públicas mediante sesión de cliente y reglas internas en transacciones revertidas.
- [x] Volver a ejecutar toda la suite después de los cambios: 42 de 42 pruebas aprobadas en 6 archivos.
- [x] Abrir en celular las pantallas de cliente, carrito y administración; comprobar permisos, bloqueos, pestañas y configuración sin errores de ejecución.
- [x] Completar `docs/anitrax-wallet-informe.md` con alcance, resultados y bloqueos reales.
- [ ] Activar y comprobar una recarga real de punta a punta: los cuatro métodos siguen desactivados hasta recibir los datos e instrucciones reales del propietario.
- [x] Guardar los cambios de código y documentación en el historial del proyecto.

## Restauración tras el remix (4)

- [x] Diagnosticar el remix nuevo: código y estructura de tablas presentes, pero las 23 tablas con 0 filas y los tres disparadores de `auth.users` ausentes.
- [x] Restaurar la fila de ajustes, las 4 categorías, los 4 métodos de pago (desactivados y sin datos) y los módulos FINANCE con POINTS y WALLET activos y PAY y TRUST bloqueados.
- [x] Restaurar los 10 productos con los precios MXN de la copia guardada del catálogo (15, 41, 66, 123, 240, 600, 43, 9, 32,50 y 137).
- [x] Reconectar los disparadores `create_customer`, `points_signup_referral` y `assign_owner` sobre `auth.users`.
- [x] Confirmar el correo de propietario guardado: `assign_owner` concede administrador a emautjjr@gmail.com únicamente después de confirmar su correo.
- [x] Pruebas WALLET reescritas sin ampliar permisos de `sandbox_exec`: 17 aprobadas y sin movimientos financieros permanentes.

## ANITRAX FINANCE — Parte 3 (WALLET)

- [x] Revisar tablas, permisos y pantallas existentes; reutilizar cuentas, movimientos, operaciones y solicitudes.
- [x] Activar WALLET en la base con saldos real y promocional, recargas con aprobación, compras, devoluciones y auditoría; PAY y TRUST siguen bloqueados.
- [x] Reglas confirmadas: promocional hasta 50 % por compra y primero; recargas de 50 a 5,000 MXN.
- [x] Pantalla WALLET del cliente: saldos, solicitud de recarga con comprobante, solicitudes e historial.
- [x] Carrito y compras: usar saldos, mostrar descuento por tipo y lo que falta por pagar.
- [x] Panel de administración WALLET: recargas, clientes, movimientos, ajustes, auditoría y configuración.
- [x] Pruebas automatizadas y en pantalla; informe final en `docs/anitrax-wallet-informe.md`; la recarga real queda bloqueada por los métodos desactivados.

## Restauración tras el remix (3)

- [x] Diagnosticar "No se pudo cargar la tienda": la base llegó vacía otra vez (sin ajustes, categorías, productos, métodos de pago ni módulos FINANCE) y sin los tres disparadores de registro.
- [x] Restaurar ajustes, 4 categorías, 4 métodos de pago desactivados, módulos FINANCE (solo POINTS activo) y los disparadores de registro, referido y propietario.
- [x] Crear un producto inicial por categoría con la imagen y el precio "desde" de la copia guardada del inicio (15, 43, 9 y 123 MXN).
- [x] La tienda abre aunque falte la fila de ajustes; 26 pruebas aprobadas y comprobado en pantalla de celular.
- [ ] Lista completa de productos y precios: no venía en el proyecto; espera la lista real del propietario.

## Restauración tras el remix (2)

- [x] Diagnosticar de nuevo: la base del remix llegó otra vez vacía (0 productos, 0 categorías, 0 ajustes, 0 perfiles) y los dos disparadores de `auth.users` no venían, así que el registro no creaba ficha de cliente.
- [x] Restaurar 4 categorías, 10 productos con los precios MXN de la copia guardada del sitio y la fila de ajustes de tienda.
- [x] Reconectar los disparadores `create_customer` (alta de ficha) y `assign_owner` (administrador al confirmar el correo del propietario).
- [x] Comprobar en el navegador que catálogo, inicio y soporte vuelven a abrir, y que un registro real crea su ficha con código de cliente.
- [ ] Subir las imágenes de los productos: la tienda muestra "Imagen pendiente" porque los archivos no llegaron con el remix.

## ANITRAX FINANCE — Parte 2

- [x] Restaurar módulos FINANCE, fichas de puntos, registro con referido y métodos de pago perdidos en el remix; 26 pruebas aprobadas e informe en docs/anitrax-points-informe.md.
- [ ] Ver el panel de administración POINTS en pantalla: espera la confirmación del correo del propietario.
- [x] Reutilizar tablas y activar únicamente POINTS; corregir has_role y mantener bloqueados WALLET/PAY/TRUST.
- [x] Implementar compras, compensaciones, referidos, canjes transaccionales e idempotencia.
- [x] Integrar panel POINTS, registro con referido, canje en carrito y administración con configuración y ajustes.
- [x] Probar reglas, permisos, reintentos, cancelaciones y reversiones; entregar informe con resultados y pendientes.

## Restauración tras el remix

- [x] Diagnosticar el estado: el remix trajo código y estructura de tablas, pero la base de datos llegó vacía (0 productos, 0 categorías, sin ajustes) y todas las páginas fallaban.
- [x] Restaurar ajustes de tienda, 4 categorías y 10 productos con los precios MXN de la copia guardada del sitio.
- [x] Volver a conectar los disparadores de registro: crear ficha de cliente al registrarse y asignar administrador al confirmar el correo del propietario.
- [x] Comprobar en el navegador que el catálogo vuelve a abrir y que la prueba de aislamiento de clientes vuelve a pasar.
- [x] Corregir las pruebas de FINANCE con una cuenta temporal propia y transacciones revertidas, sin ampliar permisos ni tocar clientes reales; 9 pruebas financieras aprobadas.
- [ ] Subir las imágenes de los productos: la tienda muestra "Imagen pendiente" porque los archivos no llegaron con el remix.

## ANITRAX FINANCE — Parte 1

- [x] Auditar arquitectura, relaciones, permisos y conflictos existentes.
- [x] Añadir estructura modular mediante migración aditiva, sin reglas ni activación financiera.
- [x] Crear sección FINANCE con los cuatro módulos inactivos y acceso a la cuenta existente.
- [x] Completar únicamente la verificación pendiente de seguridad, no duplicación, auditoría y conservación del comercio; 19 pruebas aprobadas y FINANCE comprobado con cuenta temporal en celular y escritorio.
- [x] Reparar por migración el bloqueo que consultaba un campo inexistente en cuentas financieras, conservando los cuatro módulos desactivados.
- [x] Entregar informe de arquitectura, tablas, relaciones, políticas, riesgos de ambas revisiones de seguridad y límites de verificación en docs/anitrax-finance-parte-1.md.

## Tienda existente

- [x] Restaurar y conectar tienda funcional con datos persistentes y permisos.
- [x] Probar perfil, LD persistente, carrito, pedidos, comprobantes y confirmación administrativa con cuenta temporal.
- [x] Probar login por contraseña, cierre de sesión, catálogo y búsqueda en celular y escritorio; 10 pruebas automatizadas aprobadas.
- [x] Verificar aislamiento de perfiles, pedidos, carritos y rechazo de escalada administrativa.
- [ ] Propietario: crear y confirmar emautjjr@gmail.com para entrar a administración; espera confirmación de su correo.
- [ ] Recepción de pagos: completar cuentas e instrucciones de transferencia, OXXO, Zelle y Binance; faltan datos reales del propietario y los métodos siguen desactivados.
- [ ] USD: definir precios individuales o tipo de cambio desde administración; falta decisión comercial del propietario.
- [x] Sin publicar, conectar dominio, cobros automáticos ni expansiones futuras.
- [ ] Registro con confirmación por correo: formulario y validación implementados; falta verificar recepción y enlace de confirmación en un correo real del propietario (no se enviaron mensajes a direcciones inventadas).
