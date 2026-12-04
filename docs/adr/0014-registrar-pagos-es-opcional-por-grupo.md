# Registrar pagos es opcional por grupo

**Estado:** vigente.

## Contexto

Marcar transferencias como pagadas (los **Payments**) hace que los saldos sigan al día mientras el grupo vive, pero cuesta: un botón en cada transferencia sugerida, una sección de pagos y la regla de gasto cubierto (decisión 76). Muchos grupos son de una sola vez (un asado): la gente calcula, comparte el resumen, transfiere por el banco y no vuelve. Para ellos todo eso es ruido. Los grupos largos (un viaje, la casa) sí lo necesitan.

## Decisión

- **`Group.recordPayments`** (booleano) es un ajuste del grupo, **apagado por defecto**. En la interfaz se llama «Registrar pagos» (término nuevo en `CONTEXT.md`). Crear un grupo no ofrece el interruptor: nace apagado.
- **Un grupo con pagos se comporta como encendido, siempre** (`isRecordingPayments(group)` = `recordPayments || payments.length > 0`). La interfaz usa esa función, nunca el campo solo: así nunca se esconden pagos que ya existen, aunque lo guardado diga `false`.
- **Apagado:** Saldos muestra las transferencias sugeridas sin «Marcar como pagado» y sin la sección «Pagos registrados» (que de todos modos no existiría, porque no hay pagos). Los cálculos no cambian. La tarjeta de Mis grupos no muestra estado: ni «Al día» ni «Pendiente» en rojo (decisión 65), porque sin pagos el grupo nunca llegaría a «Al día»; el total gastado sigue arriba a la derecha, como siempre. **Encendido:** todo como antes (decisiones 65 y 76 intactas).
- **Dónde se enciende:**
  1. Una tarjeta en Saldos, «¿Van a ir pagando de a poco?», solo si está apagado, el grupo tiene transferencias sugeridas y no es una captura. «Activar» lo enciende; «Ahora no» la oculta para siempre en ese grupo y dispositivo (`divizy.payments-card.dismissed.<id del grupo>` en `localStorage`, con `try/catch`; sin almacenamiento la tarjeta reaparece, no se rompe nada).
  2. «Editar grupo»: interruptor «Registrar pagos».
- **No se puede apagar mientras haya pagos** (`canDisableRecordPayments`, `setRecordPayments` devuelve `record_payments_locked`): el interruptor queda encendido y deshabilitado con «Para apagarlo, primero elimina los pagos registrados.». Es la misma idea que cambiar la moneda (ADR 0009): la regla vive en el dominio y la interfaz solo la refleja.
- **Almacenamiento:** el documento sigue en **v4**. `recordPayments` se agrega como `currency` en el ADR 0009: el esquema lo lee con `default(false)`, así que todo lo guardado antes sigue siendo válido y no hay migración que escribir. Un grupo antiguo con pagos queda efectivamente encendido por la regla anterior. Costo: una versión anterior de la app que lea el documento ignora el campo (Zod lo descarta); no pierde datos.
- **Capturas y links (ADR 0006, 0013):** la bandera **no viaja** y el formato del link (`v3.`) no cambia. Una captura se ve como un grupo con `recordPayments = payments.length > 0`: si tiene pagos, los muestra de solo lectura; si no, no hay nada que registrar. La **copia editable** (`copySnapshotAsGroup`) nace con `recordPayments = true` si la captura tiene pagos y `false` si no.
- **Medición (ADR 0012):** `payments_enabled` con `source`: `balances_card` o `group_settings` (solo al pasar de apagado a encendido), y `payments_card_dismissed`. Ninguno lleva datos del grupo.

## Considered Options

- **Preguntar al crear el grupo (un interruptor en «Crear grupo»).** Agrega una decisión a quien solo quiere dividir un asado, justo en el momento en que menos sabe si la va a necesitar. Descartado: se ofrece cuando ya hay transferencias que mostrar.
- **Dejarlo siempre encendido.** Es el comportamiento de antes: complica los grupos de una sola vez. Descartado por el dueño del producto.
- **Apagar y esconder los pagos existentes.** Se perderían de vista montos que afectan los saldos. Descartado: con pagos, siempre encendido.
- **Subir el documento a v5 con una migración que ponga `recordPayments`.** Sin cambiar datos obligaría a una migración vacía (mismo razonamiento del ADR 0009).
- **Llevar la bandera en el link (`v4.`).** Se puede deducir de los pagos de la captura y no vale subir la versión del formato.

## Consequences

- Los grupos nuevos no ven «Marcar como pagado» hasta que activan «Registrar pagos»: es lo que se busca, y la tarjeta de Saldos lo ofrece una vez.
- Quien ya usaba pagos no nota nada: sus grupos tienen pagos y siguen encendidos.
- Las pruebas de extremo a extremo que marcan pagos primero encienden «Registrar pagos» (`enablePayments` en `e2e/payments.ts`).
- La tarjeta de Mis grupos de un grupo apagado es distinta de la de uno encendido; las capturas de pantalla de referencia cambian.
