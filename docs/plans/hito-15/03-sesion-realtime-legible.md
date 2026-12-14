# Plan 03 — La sesión de Realtime dice qué operación es cada cosa y qué se perdió

## Contexto

- **Dos operaciones vivas con el mismo nombre no se distinguen.**
  `apps/async/src/renderer/activity/components/panel/LiveOperations.tsx` pinta solo
  `name ?? messages('operationAnonymous')` y el botón de detener. El store
  (`apps/async/src/renderer/operation-composer/live-operations-store.ts`) ya guarda `startedAt`
  y nadie lo muestra. Lanzar dos veces la misma suscripción deja dos fichas iguales: no se sabe
  cuál se detiene.
- **Un evento que llega después de detener sale sin nombre.**
  `apps/async/src/renderer/operation-composer/track-operation-frames.ts`: el marco de una
  operación que ya no está viva «pasa como vino». El servidor puede mandar un `next` que cruzó
  con el `stop`: la fila queda anónima.
- **Pedir el schema con la conexión cerrada falla con un texto que no dice qué hacer.**
  `apps/async/src/main/ws/operation-sockets.ts` contesta `ws-send-failed` («the socket is not
  open»). La introspección de Realtime viaja por el socket abierto
  (`apps/async/src/main/ws/introspect-over-socket.ts`).
- **La actividad descarta lo viejo en silencio.**
  `apps/async/src/renderer/activity/activity-store.ts` quita del frente hasta cumplir los topes
  (500 por defecto, 2 MiB). La grabación a disco sí escribe una línea de hueco; la ventana no
  dice nada: quien vuelve tras una hora cree que ve todo.

## Decisiones base

- **La hora de inicio distingue.** Hora local con segundos junto al nombre. Un ordinal («#2»)
  cambia de significado cuando la primera termina; la hora no.
- **Se recuerda un número acotado de operaciones terminadas.** Las últimas 50 por conexión, solo
  id y nombre. Memoria plana: es una regla del proyecto.
- **El evento tardío se pinta, con su nombre y marcado.** Ocultarlo esconde lo que el servidor
  hizo. Marca «después de detener».
- **Pedir el schema no conecta por su cuenta.** Conectar corre scripts y abre un socket: lo
  decide el usuario. El texto dice que conecte, y el error se va al abrir la conexión.
- **Los descartes se cuentan, no se guardan.** Un contador por conexión y una línea al principio
  de la lista. Los topes no cambian.

## No entra aquí

- El marco `lost` y la regla de reanudación: plan 01.
- Códigos de error propios para lo que hoy es `bad-request`: plan 04.
- Línea de tiempo de dos conexiones a la vez: `docs/specs/pendiente.md` §5.
- Avisar o pedir confirmación al repetir una suscripción idéntica: nada bloquea al usuario.

## Librerías antes que código

| Pieza           | Candidata                         | Decisión                                          |
| --------------- | --------------------------------- | ------------------------------------------------- |
| Formato de hora | `Intl.DateTimeFormat` del runtime | Se usa, con el idioma de la interfaz              |
| Memoria acotada | `lru-cache`                       | No. Un `Map` con tope de 50 y borrado del primero |

El plan no añade dependencias.

## Las dos apps

| Pieza                                                       | Dónde vive                      | Quién la usa                                                               |
| ----------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------- |
| Fichas de operaciones, evento tardío, contador de descartes | `apps/async/src/renderer`       | Solo Realtime: filas «Pestaña» y «Lado derecho» de la tabla de diferencias |
| Código `graphql-schema-closed`                              | `packages/ipc`, `packages/i18n` | Solo Realtime: en Request el schema se pide por HTTP                       |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: Cada operación viva lleva su hora de inicio

**Objetivo.** Dos operaciones con el mismo nombre se distinguen a la vista y para un lector de
pantalla, y se sabe cuál detiene cada botón.

```check
contains apps/async/src/renderer/activity/components/panel/LiveOperations.tsx "startedAt"
contains packages/i18n/src/lang/en/connections.json "liveOperationSince"
contains packages/i18n/src/lang/es/connections.json "liveOperationSince"
matches apps/async/tests/unit-dom/activity/live-operations.test.tsx /liveOperationSince|since/
```

**Cambios.**

- `LiveOperations.tsx`: junto al nombre, la hora de `startedAt` (`HH:MM:SS`, cifras tabulares,
  tono secundario). El nombre accesible del botón de detener usa `liveOperationSince`.
- `packages/i18n/src/lang/{en,es}/connections.json`: `liveOperationSince` («{{name}}, started
  at {{time}}» / «{{name}}, iniciada a las {{time}}»). `npm run i18n`.
- `apps/async/tests/unit-dom/activity/live-operations.test.tsx`: dos operaciones con el mismo
  nombre → dos botones con nombres accesibles distintos; detener el segundo detiene el segundo
  id.

**No hacer.** Ordinales. Otra fila o tooltip: la ficha es una línea.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-dom/activity/live-operations.test.tsx` y
`npm run ci:check -- apps/async/src/renderer/activity packages/i18n`. Con la app: dos
suscripciones iguales, dos fichas con horas distintas.

### [x] Fase 2: Un evento que llega tras detener conserva el nombre y lo dice

**Objetivo.** El marco de una operación ya terminada se pinta con el nombre que tuvo y la marca
«después de detener».

```check
contains apps/async/src/renderer/operation-composer/live-operations-store.ts "recentlyEnded"
contains apps/async/src/renderer/operation-composer/track-operation-frames.ts "late"
contains packages/i18n/src/lang/en/connections.json "operationLate"
contains packages/i18n/src/lang/es/connections.json "operationLate"
matches apps/async/tests/unit-dom/operation-composer/track-operation-frames.test.ts /late/
```

**Cambios.**

- `live-operations-store.ts`: al terminar una operación (`end`), su id y su nombre pasan a
  `recentlyEnded`, un mapa por conexión con tope de 50 (al pasar, sale el más viejo). `clear` y
  `reset` lo vacían.
- `track-operation-frames.ts`: un marco cuyo `operationId` no está vivo y sí en
  `recentlyEnded` sale con ese nombre y `late: true`. Uno que no está en ningún lado pasa como
  hoy.
- Fila de la actividad que pinta el nombre de la operación: con `late`, añade `operationLate`
  («after stop» / «después de detener») en tono secundario.
- Tests: `live-operations-store.test.ts` (tope de 50, vaciado), `track-operation-frames.test.ts`
  (tardío con nombre; desconocido como vino; el marco que termina la operación no es tardío) y
  el test de fila.

**No hacer.** Guardar payloads ni marcos de operaciones terminadas. Ocultar el evento tardío.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-dom/operation-composer apps/async/tests/unit-dom/activity`
y `npm run ci:check -- apps/async/src/renderer packages/i18n`.

### [x] Fase 3: Pedir el schema con la conexión cerrada dice que hay que conectar

**Objetivo.** «Fetch schema» sin socket abierto contesta con un texto que dice qué hacer, y el
error desaparece al abrir la conexión.

```check
contains packages/ipc/src/result/error-code.ts "graphql-schema-closed"
contains packages/i18n/src/lang/en/errors.json "graphql-schema-closed"
contains packages/i18n/src/lang/es/errors.json "graphql-schema-closed"
matches apps/async/tests/unit-node/main/ws/introspect-over-socket.test.ts /graphql-schema-closed/
```

**Cambios.**

- `packages/ipc/src/result/error-code.ts`: código `graphql-schema-closed`.
- `apps/async/src/main/ws/introspect-over-socket.ts`: sin socket abierto contesta ese código en
  vez de `ws-send-failed`.
- `packages/i18n/src/lang/{en,es}/errors.json`: «Connect first: the schema is asked over the
  open connection.» / «Conecta primero: el schema se pide por la conexión abierta.»
  `npm run i18n`.
- Donde Realtime monta el estado del schema (`GraphqlSchemaRowLoaded` en
  `apps/async/src/renderer/features/connections/components/dialog/GraphqlSettingsRows.tsx` y
  `GraphqlOperationHalfLoaded` en `…/components/panel/EventHalf.tsx`): cuando el estado de la
  conexión pasa a `open`, un error `graphql-schema-closed` guardado se limpia. No pide el
  schema solo.
- Tests: `introspect-over-socket.test.ts` (código nuevo) y un test de ventana: error visible →
  la conexión abre → el error ya no está.

**No hacer.** Conectar al pulsar «Fetch schema». Deshabilitar el botón.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-node/main/ws apps/async/tests/unit-dom/features/connections packages/ipc/tests packages/i18n/tests`
y `npm run ci:check -- apps/async/src packages/ipc packages/i18n`.

### [x] Fase 4: La actividad dice cuántos eventos descartó

**Objetivo.** Cuando los topes quitaron eventos viejos, la lista empieza con una línea que dice
cuántos faltan.

```check
contains apps/async/src/renderer/activity/activity.slice.ts "droppedCount"
contains apps/async/src/renderer/activity/activity-store.ts "droppedCount"
contains packages/i18n/src/lang/en/connections.json "activityDropped"
contains packages/i18n/src/lang/es/connections.json "activityDropped"
matches apps/async/tests/unit-dom/activity/activity-store.test.ts /droppedCount/
```

**Cambios.**

- `activity.slice.ts` y `activity-store.ts`: contador `droppedCount` por conexión. Sube en lo que
  devuelve la poda (la función que hoy hace `buffer.slice(start)` contesta también cuántos
  quitó). Limpiar la actividad lo pone a cero.
- Lista de la actividad: con `droppedCount > 0`, primera fila fija, no seleccionable, con
  `activityDropped` («{{count}} earlier events are no longer kept» / «{{count}} eventos
  anteriores ya no se guardan»), con plural. No entra en la búsqueda ni en los filtros.
- Tests: `activity-store.test.ts` (cuenta exacta al pasar el tope por número y por bytes; cero
  al limpiar) y un test de lista (la línea aparece y dice el número).

**No hacer.** Cambiar los topes. Guardar los eventos quitados. Toast.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-dom/activity` y
`npm run ci:check -- apps/async/src/renderer/activity packages/i18n`. Con la app: tope en 200,
recibir 300 eventos: la lista empieza con «100 eventos anteriores ya no se guardan».

## Deudas

- `windowTail` (main) quita sin contar lo que sobra de un lote único de más de 2000 entradas o 2 MiB: la línea de la actividad no lo incluye. El push tendría que llevar el número.
