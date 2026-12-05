# ANITRAX POINTS — Informe final (Parte 2)

## Estado
- POINTS activado; WALLET, PAY y TRUST siguen desactivados (bloqueo en base de datos).
- Tras el remix faltaban los módulos FINANCE, las fichas de puntos de clientes existentes, el disparador de registro con referido y los 4 métodos de pago; se restauraron (métodos desactivados y sin datos).

## Reglas iniciales (provisionales, editables en Administración → POINTS)
1 punto por cada $10 MXN · canje en bloques de 100 puntos = $10 MXN · compra mínima $50 · descuento máximo 50 % · invitador 50 / invitado 25 tras primera compra de $100 o más · sin vencimiento · sin conversión USD (canje en USD bloqueado).

## Pruebas automatizadas: 26 de 26 aprobadas
- Tienda (10), FINANCE seguridad (9), POINTS reglas (7): puntos por compra completada y pagada, sin puntos sin pago confirmado o si está cancelado, sin duplicados al repetir eventos, saldo nunca negativo, ajustes solo para administradores, canje mayor al saldo rechazado.

## Simulación completa revertida (sin datos guardados)
| Flujo | Resultado |
| --- | --- |
| Compra $500 pagada y completada | +50 |
| Cancelar esa compra | vuelve a 0 |
| Máximo canjeable en carrito de $200 | 1000 puntos (50 %) |
| Canje de 150 (no múltiplo de 100) | rechazado |
| Pedido con 1000 puntos | total $100, saldo −1000 |
| Reintento con la misma clave | mismo pedido, sin doble descuento |
| Cancelar pedido con canje | puntos devueltos |
| Registro con código de referido | pendiente → verificado tras compra de $150 |
| Recompensas de referido | invitador +50; invitado 15 + 25 = 40 |

## Vista previa
- Panel POINTS de cliente comprobado en celular con cuenta de prueba: saldo, código de referido, condiciones.

## Pendientes / no verificado
- Panel de administración POINTS en pantalla: no hay cuenta administradora hasta que se confirme emautjjr@gmail.com.
- Canje real en el carrito de punta a punta: requiere al menos un método de pago activo con datos reales.
- Las cuentas con historial financiero no pueden borrarse (registro inmutable); las pruebas reutilizan una sola cuenta fija qa-pruebas@anitrax.test.
