# Copia editable de una captura

Una **Snapshot** (Captura) abierta desde un link es de solo lectura (ADR 0006). Esta decisión **enmienda, no reemplaza** esa regla: la captura sigue intacta, pero quien la recibe puede hacer una **Copia editable**, un grupo propio y aparte.

## Contexto

Divizy no tiene backend ni va a tenerlo (decisión 234 del plan), así que "compartir para editar entre todos" no existe. Aun así, hay gente que recibe el link de un grupo y quiere seguir usándolo: agregar el gasto que faltó, registrar un pago, corregir un monto. Con solo lectura la única salida era volver a escribir todo a mano.

## Decisión

- En la vista de una captura (la abierta desde un link y la guardada en "Compartidos conmigo") aparece **"Hacer una copia editable"**. Pide confirmación: "¿Hacer una copia editable?", con el aviso de que es una copia aparte y de que los cambios no viajan en ninguna dirección.
- Al confirmar se crea un **grupo propio** a partir de la captura (`copySnapshotAsGroup`, dominio puro):
  - **Ids nuevos** para el grupo, los miembros, los gastos y los pagos, que nunca coinciden con los de la captura, con otro grupo ni con una copia posterior; todas las referencias (quien pagó, participantes, valores de la división, de quién a quién va un pago) se reasignan.
  - Se conservan los nombres, las caras (color y semilla), la moneda, los montos, las divisiones, las fechas y los pagos. Por eso los saldos y las transferencias sugeridas de la copia son los de la captura.
  - El nombre es el de la captura más " (copia)", recortado para no pasar del largo máximo de un nombre de grupo.
- **"Quién eres"** (ADR 0007) se lleva: si la persona ya había elegido un miembro en la captura, queda elegido su equivalente en el grupo nuevo (`group:<id>`); "Solo estoy mirando" pasa a "No soy parte de este grupo". Si no había elección, el grupo nuevo pregunta como cualquier otro.
- La captura queda como estaba, guardada o no. La persona va a Gastos del grupo nuevo y ve "Copia creada. Los cambios que hagas aquí son solo tuyos."
- Se mide `snapshot_copied`, sin propiedades (ADR 0012).
- Término nuevo en `CONTEXT.md`: **Editable copy** (Copia editable).

## Considered Options

- **Hacer editable la captura guardada** (quitar el solo lectura): mezcla datos ajenos con propios y rompe la regla de "de cada grupo se guarda a lo más la captura más nueva", porque un link nuevo tendría que pisar o fusionarse con cambios locales. Descartado.
- **Conservar los ids de la captura** (`m0`, `e0`...): chocan con los de otra copia del mismo link y con la elección guardada de la captura. Descartado.
- **Copiar sin confirmar**: crearía grupos por un toque accidental y no dejaría claro que no hay sincronización.
- **Fusionar o sincronizar la copia con links nuevos**: requiere ids estables y resolución de conflictos, es decir, backend. Descartado.

## Consequences

- **Dos versiones que se separan, por diseño.** La copia y el grupo original dejan de parecerse apenas alguien cambia algo; no hay fusión ni sincronización. Para ver los cambios de la otra persona hay que pedirle un link nuevo (y, si se quiere, hacer otra copia).
- Se pueden hacer varias copias de la misma captura; cada una es un grupo distinto y se elimina como cualquiera.
- El solo lectura de la ADR 0006 no cambia: la captura, el link y el formato siguen igual. Nada nuevo viaja en el link.
- La copia nace con `createdAt` y `updatedAt` del momento de copiar; los gastos y pagos conservan su `createdAt`, así que el orden de las listas es el mismo.
