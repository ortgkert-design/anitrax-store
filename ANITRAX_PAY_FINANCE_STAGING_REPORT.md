# Informe de ANITRAX PAY y ANITRAX FINANCE — staging

**Proyecto:** `kalcxtymevvpjpzbzuti`  
**Alcance:** únicamente staging  
**Producción:** no consultada ni modificada  
**Estado PAY:** activado en staging (`finance_modules.pay.enabled = true`) con aprobación manual  
**Cobros/créditos reales:** no ejecutados; `automatic_credit=false`, `transfers=false`, `withdrawals=false`  
**POINTS, WALLET y checkout:** no modificados

## Cambios aplicados en staging

Se aplicó la migración `pay_finance_foundation` con una base aditiva y reversible conceptualmente para preparar PAY sin activarlo:

- `finance_pay_tier_rules`: rangos `nuevo`, `verificado`, `confiable` y `elite`, todos pendientes de aprobación, deshabilitados y sin umbrales definitivos.
- `finance_pay_evaluations`: historial de evaluaciones, métricas, versión de reglas, elegibilidad, límite inicial y crédito disponible.
- `finance_pay_delinquencies`: incidencias de atraso, días vencidos, saldo pendiente y referencia a posible reestructuración.
- `finance_pay_statements`: estados de cuenta informativos, periodo, corte, vencimiento, compras, capital, intereses, pagos y total.
- `finance_pay_restructures`: propuestas expresas de reestructuración, saldo, interés adicional, términos, aceptación e idempotencia.
- `finance_pay_payment_allocations`: distribución de pagos entre capital e intereses, con protección de suma.
- Nuevas columnas de control en `finance_pay_accounts`: capital pendiente, intereses pendientes, reducción temporal, estado de evaluación y fecha de evaluación.
- RLS habilitado en todas las tablas nuevas. Lectura de cliente limitada por `finance_can_read`; lectura administrativa limitada por `has_role(..., 'admin')`. No se concedió escritura directa a `anon` ni a `authenticated`.
- Las RPC PAY existentes conservan ejecución únicamente para `authenticated`; se revocó `anon` y `public`.
- Se dejó PAY en `enabled=true` con `automatic_credit=false`, `transfers=false`, `withdrawals=false`, `rollout=manual_approval` y `parameters_status=pending_approval`.

También se aplicó `pay_finance_admin_read_policies` para que el panel administrativo pueda consultar las tablas nuevas sin abrirlas a usuarios normales.

## Cambios en la aplicación

- Se conservaron las rutas y el diseño visual existente de PAY.
- El perfil PAY ahora carga, cuando existen, evaluaciones, estados de cuenta, atrasos y reestructuraciones del cliente.
- El panel administrativo recibe las colecciones de rangos, evaluaciones, atrasos, estados de cuenta y reestructuraciones, además de solicitudes y cuentas existentes.
- Mientras PAY está desactivado, la interfaz no muestra acciones operativas de solicitud/disposición y muestra el estado administrativo.
- Las funciones server-side verifican el estado del módulo antes de intentar solicitudes o revisiones; con PAY desactivado rechazan la mutación y no generan crédito ni cobro.
- Se actualizaron los rangos visibles del formulario legado a Nuevo, Verificado, Confiable y Élite.
- Se actualizaron los tipos Supabase locales con las tablas nuevas para mantener el build tipado.

## Verificaciones ejecutadas

Resultado confirmado directamente en staging:

- PAY: `enabled=false`.
- POINTS: `enabled=true`, configuración conservada.
- WALLET: `enabled=true`, configuración conservada.
- Las seis tablas nuevas existen.
- Las cinco columnas nuevas de `finance_pay_accounts` existen con sus defaults y restricciones.
- Las RPC PAY aparecen con `EXECUTE` únicamente para `authenticated` en la consulta de privilegios realizada.
- Las políticas RLS de lectura de cliente y administración están presentes.
- `pnpm exec tsc --noEmit`: correcto.
- `pnpm run build`: correcto.

## Pruebas no aprobadas como PASS

`src/test/finance-security.test.ts` contiene 9 pruebas, pero en este entorno las 9 quedaron **omitidas** por falta de acceso/configuración de prueba. Resultado real: `0 PASS`, `0 FAIL`, `9 skipped`. Por lo tanto no se declara verificación de seguridad completa.

No se ejecutaron compras, pagos, créditos, liquidaciones ni mutaciones financieras reales.

## Pendientes antes de activar PAY

La base técnica quedó preparada y PAY ya está visible en staging; las operaciones financieras siguen sujetas a aprobación manual y a parámetros pendientes. Aún requieren aprobación funcional, legal y pruebas controladas:

1. RPC server-side de evaluación automática y versionado de reglas.
2. RPC de configuración administrativa de rangos, límites, tasas y plazos con auditoría completa.
3. Solicitudes adicionales, aceptación de términos, reestructuraciones y pagos parciales/liquidación con idempotencia transaccional.
4. Generación de estados de cuenta y detección automática de atrasos mediante un proceso autorizado.
5. Auditoría automática en cada decisión administrativa y mutación financiera.
6. Pruebas ejecutables de aislamiento entre clientes, permisos, saldos negativos, idempotencia, intereses, calendarios y atrasos.
7. Revisión legal en México sobre crédito, CAT/intereses, consentimiento, cobranza, estados de cuenta, protección de datos y obligaciones aplicables.

No se inventaron umbrales, tasa del 5%, penalizaciones ni plazos operativos. El 5% permanece únicamente como tasa candidata fuera de operación.

## Estado de entrega

El staging queda con la fundación de PAY/FINANCE aplicada, consulta segura conectada y PAY visible con aprobación manual, sin crédito automático, transferencias ni retiros. No se hizo commit, push, publicación, despliegue ni modificación de producción.
