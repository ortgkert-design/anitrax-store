# ANITRAX WALLET — Informe final (Parte 3)

Fecha de verificación: 4 de diciembre de 2026 (UTC).

## Estado

- WALLET está activo con saldo real y saldo promocional independientes.
- La pantalla de cliente muestra saldos, solicitudes, historial, condiciones y el formulario de recarga cuando existe un método disponible.
- El carrito cotiza el uso de ambos saldos, muestra el descuento por tipo y el importe restante, y permite omitir otro método cuando WALLET cubre todo el pedido.
- El panel administrativo incluye recargas, clientes, movimientos, ajustes, auditoría y configuración.
- PAY y TRUST permanecen desactivados y bloqueados por la base de datos.
- Los cuatro métodos de pago permanecen desactivados. Por tanto, los clientes todavía no pueden enviar una recarga real.

## Reglas confirmadas

- Recargas desde $50.00 hasta $5,000.00 MXN, con un máximo de 3 solicitudes pendientes por cliente.
- El saldo promocional cubre hasta el 50 % de cada compra y se utiliza antes que el saldo real.
- Una recarga solo acredita saldo después de aprobación administrativa; enviar un comprobante no acredita por sí mismo.
- Los saldos no pueden quedar en negativo, retirarse ni transferirse.
- Al cancelar un pedido, cada importe vuelve a su tipo de saldo original y la devolución no puede duplicarse.
- Los movimientos y la auditoría son permanentes; no se sobrescriben saldos ni se borra el historial.

## Arquitectura y seguridad

- Las lecturas y acciones de la aplicación pasan por funciones de servidor con sesión autenticada.
- Las funciones públicas de WALLET comprueban al cliente o el rol administrativo dentro de la base de datos.
- Las funciones internas de escritura y saldo no están expuestas a `anon` ni a `authenticated`.
- Las tablas financieras no permiten escritura directa desde el navegador; las políticas de lectura separan al propietario de la ficha y al administrador.
- Las operaciones y solicitudes usan claves de idempotencia; los movimientos tienen una operación única.
- Los ajustes administrativos exigen motivo y conservan actor, fecha, operación y auditoría.
- No se ampliaron los permisos de `sandbox_exec` ni se cambiaron reglas de seguridad para hacer pasar las pruebas.

## Pruebas automáticas reescritas

Resultado final: **42 de 42 pruebas aprobadas en 6 archivos**.

| Archivo                     | Pruebas | Resultado |
| --------------------------- | ------: | --------- |
| `commerce.test.ts`          |       8 | Aprobadas |
| `commerce-security.test.ts` |       1 | Aprobada  |
| `app-routing.test.tsx`      |       1 | Aprobada  |
| `finance-security.test.ts`  |       8 | Aprobadas |
| `points-rules.test.ts`      |       7 | Aprobadas |
| `wallet-rules.test.ts`      |      17 | Aprobadas |

La versión anterior de `wallet-rules.test.ts` ejecutaba funciones directamente desde `sandbox_exec` y actualizaba configuración con ese rol; por eso fallaba con errores de permiso. La reescritura usa dos vías sin permisos nuevos:

1. Las funciones públicas se ejercitan mediante una sesión real de cliente y la API de la aplicación.
2. Las reglas internas del libro mayor usan filas temporales dentro de transacciones que terminan en `ROLLBACK`.

El rol administrativo necesario por los disparadores internos existe solo dentro de esas transacciones y se revierte con ellas. Las pruebas no dejan movimientos, solicitudes, pedidos ni saldos financieros permanentes. Un método de pago temporal e inactivo, usado para comprobar el rechazo, se elimina al terminar la prueba.

### Cobertura de WALLET

- Valores exactos de recarga, límite promocional, orden de uso y máximo de pendientes.
- Rechazo de $49.99, $5,000.01 y $50.001 MXN sin crear solicitudes.
- Rechazo de un método inactivo con importe y referencia válidos.
- Separación de saldo real y promocional; saldo nunca negativo.
- Claves únicas de operaciones, solicitudes y movimientos.
- Devolución por cancelación al mismo tipo de saldo, sin duplicarla al repetir el evento.
- Bloqueo de eventos posteriores cuando el saldo del pedido ya fue devuelto.
- Auditoría de movimientos y presencia del disparador que impide modificarlos o borrarlos.
- Bloqueo de PAY y TRUST.
- Rechazo de ajustes, revisiones, configuración y panel administrativo por parte de un cliente.
- Función interna de escritura no expuesta e inserción directa de carteras rechazada.
- Cotización con promocional primero, límite del 50 % y resto por pagar.
- Vista de cliente limitada a su propia ficha, solicitudes y movimientos.

## Comprobación en el navegador

Se abrió la aplicación en `localhost:8080`, en una ventana móvil de 360 × 644 CSS px, con una cuenta de prueba confirmada.

| Pantalla                                    | Comprobación                                                                                | Resultado                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `/wallet`                                   | Saldos real y promocional, solicitudes, historial y condiciones                             | Visible y sin errores de ejecución                                           |
| `/wallet`                                   | Recarga sin métodos configurados                                                            | Muestra el aviso y no presenta el botón de envío                             |
| `/carrito`                                  | Producto, cotización y sección WALLET                                                       | Visibles; ambos saldos aparecen en $0.00 y sus casillas están deshabilitadas |
| `/carrito`                                  | Compra sin método disponible                                                                | Aviso visible y botón «Crear pedido» deshabilitado                           |
| `/admin-wallet` como cliente                | Protección de acceso                                                                        | Muestra «Acceso restringido»                                                 |
| `/admin-wallet` como administrador temporal | Estadísticas y pestañas Recargas, Clientes, Movimientos, Ajustes, Auditoría y Configuración | Todas abren sin errores de ejecución                                         |
| Configuración administrativa                | Valores 50, 5000, 50 %, 3 pendientes y promocional primero                                  | Coinciden con las reglas confirmadas                                         |

No se enviaron recargas, ajustes, cambios de configuración ni pedidos desde el navegador. El rol administrativo temporal se retiró al terminar y se comprobó que ya no existe. La consola del navegador no registró errores de página durante estas comprobaciones.

La compilación más reciente registrada por la plataforma después de los cambios terminó con `build OK`.

## Pendiente y no verificado

- **Activación de recargas:** faltan los datos de recepción y las instrucciones reales de los cuatro métodos. El propietario indicó que los proporcionará después; hasta entonces permanecen desactivados.
- **Recarga real de punta a punta:** no se subió un comprobante real, no se envió una solicitud válida y no se aprobó una recarga real porque no hay métodos activos.
- **Compra real con saldo:** no se creó un pedido permanente con saldo distinto de cero. La cotización y las reglas internas se comprobaron sin dejar historial financiero de prueba.
- Las imágenes de productos que no llegaron con el remix siguen siendo un pendiente independiente de WALLET.

## Conclusión

La implementación de WALLET está compilada, sus 17 pruebas específicas y las 25 pruebas restantes pasan, y las pantallas de cliente, carrito y administración fueron abiertas y comprobadas. La única activación funcional pendiente es habilitar los métodos con datos reales y, después, ejecutar la recarga completa de comprobante → revisión → acreditación.
