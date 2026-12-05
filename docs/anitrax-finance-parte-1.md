# ANITRAX FINANCE — Informe de la parte 1

Fecha: 4 de diciembre de 2026 (UTC).

## Resultado y alcance
La base modular ya estaba implementada. Se conservó y se completaron las verificaciones pendientes, se corrigieron las pruebas que dependían de clientes reales y se reparó un fallo del bloqueo de módulos mediante una migración pequeña. No se reconstruyó la tienda ni se activaron puntos, cartera, crédito o evaluación de confianza.

## 1. Arquitectura actual
- Aplicación React con TanStack Start, páginas propias y consultas compartidas mediante TanStack Query.
- Catálogo público obtenido en el servidor con acceso de lectura limitado; cuenta, carrito, pedidos, administración y FINANCE requieren una sesión verificada.
- Autenticación y datos persistentes en Lovable Cloud. El registro crea automáticamente `profiles`; los privilegios se guardan aparte en `user_roles`, nunca en datos editables por el cliente.
- El propietario designado recibe administración únicamente tras confirmar su correo.
- `src/lib/store.functions.ts` mantiene catálogo, cuenta, carrito, checkout, comprobantes y gestión de tienda. FINANCE tiene su propio módulo de consulta en `src/lib/finance/`, sin funciones de escritura.
- `/finance` conserva la identidad negro, rojo y blanco y presenta POINTS, WALLET, PAY y TRUST desactivados, junto con operaciones y solicitudes.
- Se conserva la protección contra solicitudes externas no autorizadas y la transmisión del token de sesión a las funciones protegidas.

## 2. Clientes, productos y pedidos
```text
Cuenta autenticada → profiles → cart_items → products → categories
                         └────→ orders → order_items → products
                                  └────→ order_events
                                  └────→ payment_methods
profiles → finance_customers → solicitudes / operaciones / módulos financieros
orders ← finance_operations.order_id
```
`profiles.id` enlaza con la cuenta; `customer_code` es el código visible existente. `finance_customers.id` identifica de forma única al cliente financiero y `profile_id` es único: no se duplica la identidad de la tienda.

El checkout existente calcula totales dentro de una transacción y conserva el nombre y precio de cada producto, moneda, LD e instrucciones de pago del momento. No utiliza un total enviado por el navegador.

## 3. Tablas financieras existentes (13)
| Tabla | Finalidad y relaciones principales |
|---|---|
| `finance_modules` | Registro de los cuatro módulos y bloqueo de activación. |
| `finance_customers` | Identidad financiera única vinculada al perfil; estados preparado, suspendido o archivado. |
| `finance_operations` | Operación, cliente, módulo, actor administrador, motivo, estado y pedido opcional. |
| `finance_requests` | Solicitud, estado, clave de repetición, operación asociada y revisión administrativa. |
| `finance_points_movements` | Movimientos de puntos ligados a operación y cliente; compensación opcional de otro movimiento. |
| `finance_referrals` | Cliente que refiere, cliente referido y estado de validación. |
| `finance_wallet_accounts` | Cuenta por cliente, moneda y origen: recargado o promocional. |
| `finance_wallet_movements` | Movimientos de cartera ligados a cuenta y operación; compensaciones sin sobrescribir el historial. |
| `finance_pay_accounts` | Cuenta de crédito por cliente y moneda, con límite todavía sin reglas de asignación. |
| `finance_pay_plans` | Plan ligado a cuenta, solicitud y operación, principal y versión de condiciones. |
| `finance_pay_installments` | Cuotas por plan, número, vencimiento, importe y operación de pago opcional. |
| `finance_trust_assessments` | Evaluación, nivel, puntuación y versión de criterios; sin fórmula activa. |
| `finance_audit_log` | Tabla afectada, registro, cliente, acción, actor, fecha y datos anteriores/nuevos. |

Hay fechas de creación y actualización en entidades con estado; movimientos, evaluaciones y auditoría son registros históricos inmutables con fecha de creación. Las claves compuestas impiden asociar cuentas, planes, solicitudes y operaciones de clientes o módulos diferentes.

## 4. Seguridad y prevención de duplicados
- Las 13 tablas tienen RLS activado. No hay lectura anónima ni permisos de escritura para el navegador, ni siquiera para un navegador con sesión administrativa.
- El cliente consulta su ficha y las entidades vinculadas mediante políticas de propietario; administradores autorizados pueden consultar datos financieros. La auditoría solo es visible para administradores.
- Los referidos son visibles para las dos partes relacionadas. El registro de módulos es compartido entre usuarios autenticados porque no contiene información personal.
- Una clave de operación o solicitud es única por cliente y módulo. Cada movimiento de puntos o cartera exige una operación única; cuentas de cartera son únicas por cliente, moneda y origen.
- Movimientos, evaluaciones y auditoría no se editan ni eliminan: las futuras correcciones deben usar operaciones compensatorias.
- Los cambios importantes futuros deben pasar por funciones transaccionales que verifiquen sesión, administrador, cliente, operación e idempotencia. No se habilitó ninguna en esta parte.
- Los cuatro módulos permanecen en `enabled=false` y una restricción impide activarlos en esta fase; los disparadores bloquean las altas y cambios financieros protegidos mientras estén inactivos.
- La auditoría se escribe mediante disparadores; incluso el acceso de servicio no tiene escritura directa en `finance_audit_log`.

## 5. Cambios realizados ahora
1. Migración `0000_repair_finance_inactive_guard`: sustituye una expresión que intentaba acceder a `NEW.module` en tablas sin esa columna por una bifurcación explícita. Antes devolvía un error de campo inexistente; ahora devuelve correctamente «módulo no activado». Conserva la validación administrativa y todos los permisos.
2. Pruebas FINANCE con un perfil temporal propio, sin depender de usuarios de la tienda. Todas las altas financieras se revierten al terminar su transacción y se elimina únicamente la cuenta creada por las pruebas.
3. Registro de la estrategia de pruebas y actualización de pendientes. No se añadieron tablas redundantes, ni se cambiaron precios, pedidos o reglas financieras.

## 6. Verificaciones
- 19 pruebas aprobadas: 9 de FINANCE, 8 de reglas actuales del comercio, 1 de aislamiento de clientes/administración y 1 de navegación.
- Probados con inserciones reales y transacciones revertidas: unicidad de cliente, bloqueo de los dos orígenes de cartera, auditoría del alta y ausencia de residuos financieros.
- Comprobados en la estructura real: RLS, permisos, políticas de propietario, claves únicas, bloqueo de activación y disparadores de inmutabilidad.
- Navegador con cuenta temporal autenticada: `/finance` reconoce el perfil, muestra cuatro módulos inactivos y ambas pestañas funcionan; sin sesión redirige al acceso. Verificado a 360 × 644 y en escritorio, sin desbordamiento horizontal ni errores de página.
- Las pruebas comerciales confirman que otro cliente no puede leer perfiles, carritos o pedidos ajenos, otorgarse administración ni cambiar estados de pedidos.
- La interfaz financiera vacía es el estado esperado de esta parte; no se generaron movimientos para simular una activación.
- Límite de la verificación: las actualizaciones privilegiadas y la lectura financiera con historial no vacío no se ejecutaron con cuentas de clientes reales. Para preservar la auditoría, sus políticas y disparadores se verificaron estructuralmente; esto no sustituye pruebas transaccionales completas al activar las partes posteriores.

## 7. Riesgos y próximos cambios necesarios
La revisión rápida y la profunda terminaron. No se presenta el proyecto como libre de riesgos:

1. **Lecturas compartidas previstas:** el analizador marca el registro de módulos, las imágenes públicas del catálogo y el correo de soporte. Son datos compartidos por diseño, no saldos ni comprobantes. No almacenar allí información privada.
2. **Consulta de roles ajenos:** la función existente `has_role` permite a usuarios autenticados comprobar el rol de un UUID distinto del suyo. No otorga privilegios, pero permite inferir cuentas administrativas; conviene separar la consulta de rol propio de la validación interna antes de ampliar funciones sensibles. No se modificó aquí para preservar llamadas y disparadores existentes.
3. **Volumen de ventas público:** `bestselling_products` devuelve unidades agregadas por producto. No revela identidades, pero sí información comercial; valorar devolver solo la clasificación pública, sin cantidades.
4. **Comprobantes y revocación:** los enlaces firmados existentes duran cinco minutos. Retirar a un administrador impide nuevas consultas, pero un enlace ya emitido permanece válido hasta vencer. La revocación inmediata requeriría otro mecanismo de descarga.
5. **Activación futura:** además de retirar deliberadamente el bloqueo de esta parte, cada módulo necesita sus reglas, límites, autorizaciones y pruebas de concurrencia, compensaciones, estados e idempotencia. El acceso de servicio no debe usarse para escrituras directas que eludan esas validaciones.
6. **Eliminación de cuentas:** los vínculos financieros y la auditoría inmutable pueden impedir borrados físicos de perfiles con historia; definir conservación y anonimización sin destruir trazabilidad.
7. **Copias y migraciones:** el remix perdió datos y conexiones de registro que ya fueron restaurados; conservar exportaciones y verificar el historial de migraciones en futuras copias. Esta reparación no reconstruye retroactivamente un historial original ausente.

Pendientes de la tienda, fuera de esta parte: fotografías de productos; datos reales para recepción de pagos; decisión de precios USD; creación y confirmación de la cuenta del propietario y prueba del correo real. No impiden tener preparada la arquitectura FINANCE, pero sí completar la operación comercial.

## Conclusión
La preparación de la parte 1 queda completada con el informe y las verificaciones descritas. No se implementaron tasas de puntos, recompensas, recargas, saldos utilizables, intereses, límites de crédito ni criterios de confianza. No se publicó el proyecto.
