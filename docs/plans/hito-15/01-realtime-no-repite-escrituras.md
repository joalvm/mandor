# Plan 01 — Realtime no repite una escritura al reconectar

## Contexto

Una operación GraphQL enviada por un socket de Realtime entra en el libro de la conexión
(`packages/transport-async/src/manager/operation-book.ts`, `LiveOperation`) y sale de él solo
con `complete`, `error` o al detenerla. Cuando el socket cae y vuelve,
`resendOperations` (`packages/transport-async/src/manager/operations.ts`) recorre el libro
entero y vuelve a escribir cada operación con su nombre. Lo llama `handleState` de
`packages/transport-async/src/manager/connection-manager.ts` al reabrir.

El libro no sabe de qué tipo es cada operación. Una mutación que salió, cuyo `complete` no llegó
porque el socket cayó, se manda otra vez al volver: una escritura que nadie pidió. Lo mismo pasa
con una mutación que ya contestó `next` y cuyo `complete` se perdió. El único test del caso,
`packages/transport-async/tests/manager/connection-manager-graphql-reconnect.test.ts` («asks
again for a live subscription…»), solo prueba una suscripción.

La frontera `transport-stays-a-leaf` impide que el transporte importe `@mandor/graphql`: quien
sabe el tipo es el main de Realtime (`apps/async/src/main/ws/resolve-ws-operation.ts`), que ya
arma el payload con `graphqlOperationRequest`.

## Decisiones base

- **Solo se reanuda una suscripción.** Una suscripción es una escucha: pedirla otra vez no cambia
  nada en el servidor. Una mutación cambia datos y una query contesta una vez: reenviarlas sin
  que el usuario lo pida es actuar por él. Un clic es un envío.
- **El transporte recibe la decisión, no la deduce.** `StartOperationRequest` gana
  `resume: boolean`. El valor por defecto es `false`: lo que nadie marcó no se repite. Lo decide
  el main de Realtime con el tipo de la operación que corre.
- **Lo que no se reanuda se da por perdido y se dice.** Al caer el socket, la operación sale del
  libro y la línea de tiempo recibe un marco propio (`lost`) con su `operationId`. No es un
  error del servidor: es «no se sabe qué pasó». El usuario decide si la repite.
- **Un documento que no se puede leer no se reanuda.** Sin tipo conocido, vale la regla segura.
- **Las operaciones silenciosas no cambian.** La introspección ya se rechaza al caer
  (`rejectAnswers`).

## No entra aquí

- Distinguir dos operaciones con el mismo nombre y nombrar el evento que llega tarde: plan 03.
- El mensaje de un envío HTTP cortado después de escribir: plan 04.
- Recuperar la conexión después de agotar los intentos: plan 02.
- Reintento automático de una mutación con clave de idempotencia: nadie lo pidió.

## Librerías antes que código

| Pieza                          | Candidata                                    | Decisión                                                                                          |
| ------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Tipo de la operación que corre | `graphql` (ya instalada, vía `operationsOf`) | Se usa. `runOperationKind` se apoya en `operationsOf` y `chosenOf`, que ya existen                |
| Reanudar suscripciones         | cliente de `graphql-ws` (`retryAttempts`)    | No. Mandor lleva su propio libro para pintar cada marco; el cliente de la librería reintenta todo |

El plan no añade dependencias.

## Las dos apps

| Pieza                         | Dónde vive                                 | Quién la usa                                                        |
| ----------------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| `runOperationKind`            | `packages/graphql`                         | Realtime hoy; Request lo usa en el plan 04 para nombrar suscripción |
| `resume` y el marco `lost`    | `packages/transport-async`, `packages/ipc` | Solo Realtime: fila «GraphQL» de la tabla de diferencias (sockets)  |
| Texto «resultado desconocido» | `packages/i18n` (`connections.json`)       | Solo Realtime                                                       |

## Criterios de entrada

Ningún paquete nuevo. `runOperationKind` entra en `@mandor/graphql` con un consumidor hoy
(Realtime) y el segundo fechado en el plan 04 de este hito.

### [x] Fase 1: `@mandor/graphql` dice de qué tipo es la operación que corre

**Objetivo.** Dado un documento y el nombre elegido, se sabe si lo que corre es query, mutation
o subscription, con la misma regla que elige el nombre enviado.

```check
exports @mandor/graphql runOperationKind
contains packages/graphql/src/request/operation-to-run.ts "runOperationKind"
matches packages/graphql/tests/request /runOperationKind/
```

**Cambios.**

- `packages/graphql/src/request/operation-to-run.ts`: nueva `runOperationKind(query: string, chosen: string | undefined): OperationKind | null`. Usa `operationsOf` y la misma elección que
  `runOperationName` (`chosenOf`, y si no hay elegida, la primera operación del documento).
  Devuelve `null` si el documento no se puede leer o no tiene operaciones. `OperationKind` es el
  tipo que ya exporta `packages/graphql/src/docs/roots-of.ts`.
- `packages/graphql/src/index.ts`: exportar `runOperationKind`.
- `packages/graphql/tests/request/run-operation-kind.test.ts` (nuevo): una operación de cada
  tipo; varias con nombre elegido; varias sin elegida (corre la primera); anónima única;
  documento roto → `null`; documento sin operaciones (solo fragmentos) → `null`; nombre elegido
  que no existe → la regla de `runOperationName`, escrita en el test.

**No hacer.** Tocar `graphqlOperationRequest` ni su mensaje de suscripción (plan 04).

**Cierre.** `npm run ci:test -- packages/graphql/tests/request` y
`npm run ci:check -- packages/graphql`.

### [x] Fase 2: El transporte reanuda solo lo marcado y da el resto por perdido

**Objetivo.** Al volver el socket, solo las operaciones con `resume` se piden otra vez; las
demás salieron del libro al caer y dejaron un marco `lost` en la línea de tiempo.

```check
contains packages/transport-async/src/manager/connection-requests.ts "resume"
contains packages/transport-async/src/manager/operation-book.ts "resume"
contains packages/transport-async/src/manager/operations.ts "loseOperations"
contains packages/transport-async/src/graphql/graphql-protocol.ts "'lost'"
contains packages/ipc/src/ws/ws-activity.ts "'lost'"
file packages/transport-async/tests/manager/connection-manager-graphql-writes.test.ts
```

**Cambios.**

- `packages/transport-async/src/manager/connection-requests.ts`: `StartOperationRequest` gana
  `resume?: boolean | undefined`, con comentario: «`false` si falta. Lo cablea
  `apps/async/src/main/ws/resolve-ws-operation.ts` con el tipo de la operación».
- `packages/transport-async/src/manager/operation-book.ts`: `LiveOperation` gana
  `resume: boolean`.
- `packages/transport-async/src/graphql/graphql-protocol.ts`: `GraphqlFrameKind` gana `'lost'`.
  Es un marco local: ningún protocolo lo escribe ni lo lee del cable.
- `packages/ipc/src/ws/ws-activity.ts`: la enumeración que hoy lista `'terminate'` gana
  `'lost'`.
- `packages/transport-async/src/manager/operations.ts`:
    - `startOperation` guarda `resume: request.resume ?? false`.
    - Nueva `loseOperations(connection)`: por cada operación no silenciosa con `resume` falso,
      la saca del libro, limpia su reloj como hace `endOperation`, y registra un marco con
      `recordFrame(connection, '', { kind: 'lost', operationId }, operation.origin)`.
    - `resendOperations` queda igual: el libro ya solo tiene lo reanudable.
- `packages/transport-async/src/manager/connection-manager.ts`: `handleClosed` llama
  `loseOperations(connection)` junto a `rejectAnswers`, antes de `scheduleRetry`. Vale también
  cuando no habrá reintento: la operación se perdió igual.
- `packages/transport-async/tests/manager/connection-manager-graphql-writes.test.ts` (nuevo),
  con el servidor de `tests/support/` que ya usa el test de reconexión. Cuenta marcos `start` o
  `subscribe` que recibe el servidor:
    - mutación sin `resume`, corte antes de contestar, reapertura → el servidor recibe 1.
    - mutación que contestó `next` y no `complete`, corte, reapertura → 1.
    - query sin `resume` → 1.
    - suscripción con `resume` → 2, con el mismo id.
    - `resume` ausente → 1.
    - cada operación perdida deja un registro `lost` con su `operationId`, una sola vez.
    - corte fatal (sin reintento) también deja `lost`.
    - lo mismo sobre el protocolo `graphql-ws` antiguo (`tests/support/legacy-graphql-socket.ts`).
- `packages/transport-async/tests/manager/connection-manager-graphql-reconnect.test.ts`: los
  casos de suscripción pasan `resume: true`.

**No hacer.** Importar `graphql` ni `@mandor/graphql` en el transporte. Cambiar la política de
reintentos (plan 02).

**Cierre.** `npm run ci:test -- packages/transport-async/tests/manager packages/ipc/tests` y
`npm run ci:check -- packages/transport-async packages/ipc`.

### [x] Fase 3: El main de Realtime marca solo las suscripciones

**Objetivo.** Lo que sale de `wsOperationStart` lleva `resume` verdadero solo si la operación que
corre es una suscripción.

```check
contains apps/async/src/main/ws/resolve-ws-operation.ts "runOperationKind"
contains apps/async/src/main/ws/resolve-ws-operation.ts "resume"
matches apps/async/tests/unit-node/main/ws/resolve-ws-operation.test.ts /resume/
```

**Cambios.**

- `apps/async/src/main/ws/resolve-ws-operation.ts`: el `SocketStartOperation` que arma gana
  `resume: runOperationKind(query, operationName) === 'subscription'`. El tipo
  `SocketStartOperation` gana el campo si no lo hereda de `StartOperationRequest`.
- `apps/async/tests/unit-node/main/ws/resolve-ws-operation.test.ts`: suscripción → `true`;
  mutación y query → `false`; documento con varias, elegida la mutación → `false`; documento
  roto → `false`.

**No hacer.** Cambiar el esquema del request que manda la ventana: la ventana no decide esto.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-node/main/ws` y
`npm run ci:check -- apps/async/src/main/ws`.

### [x] Fase 4: La ventana cierra la operación perdida y dice que no se sabe el resultado

**Objetivo.** Una operación perdida deja de aparecer como viva y su fila dice que la conexión
cayó antes de la respuesta y que no se envió otra vez.

```check
contains apps/async/src/renderer/operation-composer/track-operation-frames.ts "'lost'"
contains packages/i18n/src/lang/en/connections.json "operationLost"
contains packages/i18n/src/lang/es/connections.json "operationLost"
matches apps/async/tests/unit-dom/operation-composer/track-operation-frames.test.ts /lost/
matches apps/async/tests/unit-dom/activity /operationLost/
```

**Cambios.**

- `apps/async/src/renderer/operation-composer/track-operation-frames.ts`: `ENDING` gana
  `'lost'`.
- `packages/i18n/src/lang/en/connections.json` y `es/connections.json`: clave `operationLost`.
  Inglés: «Result unknown: the connection dropped before the server answered. It was not sent
  again.» Español: «Resultado desconocido: la conexión se cayó antes de la respuesta. No se
  envió otra vez.» Luego `npm run i18n`.
- Fila de la actividad: el componente que pinta el tipo de un marco GraphQL (buscar
  `'terminate'` bajo `apps/async/src/renderer/activity`) pinta `lost` con ese texto y el nombre
  de la operación. Tono neutro: no es un fallo del servidor.
- Tests: `track-operation-frames.test.ts` (un `lost` termina la operación viva) y un test de
  fila en `apps/async/tests/unit-dom/activity/` que busque el texto por rol.

**No hacer.** Botón «reintentar» en la fila: reenviar es el botón de enviar. Diálogo o aviso que
interrumpa.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-dom/operation-composer apps/async/tests/unit-dom/activity packages/i18n/tests`
y `npm run ci:check -- apps/async/src/renderer packages/i18n`. Con `npm run dev:async`: enviar
una mutación a un servidor que no contesta, matar el servidor, levantarlo: la operación sale de
«vivas», la fila dice «Resultado desconocido» y el servidor no recibe nada más.

### [ ] Fase 5: La regla queda probada de punta a punta y escrita

**Objetivo.** Un e2e con servidor real cuenta escrituras, y la spec dice la regla.

```check
file apps/async/tests/e2e/graphql-write-once.spec.ts
file packages/transport-async/tests/manager/connection-manager-send-once.test.ts
contains docs/specs/mandor.md "solo se reanuda una suscripción"
```

**Cambios.**

- `apps/async/tests/e2e/graphql-write-once.spec.ts` (nuevo), con el servidor de
  `apps/async/tests/e2e/support/graphql-flow.ts` ampliado para contar operaciones recibidas y
  cortar el socket a pedido: mutación → corte → reconexión → el contador sigue en 1 y la fila
  dice el texto de `operationLost`; suscripción → corte → reconexión → vuelve a recibir eventos.
- `packages/transport-async/tests/manager/connection-manager-send-once.test.ts` (nuevo): la
  misma invariante para lo que no es GraphQL. Un `send` de WebSocket y un `emit` de Socket.IO
  hechos justo antes de un corte llegan al servidor como mucho una vez tras reconectar; un
  `send` con el socket caído falla y no queda en cola.
- `docs/specs/mandor.md`, tabla de diferencias, fila «Reintento»: añadir «Al volver, solo se
  reanuda una suscripción; una query o una mutación en curso se da por perdida y se dice».

**No hacer.** Subir tiempos de espera del e2e para que pase: se espera por condición.

**Cierre.** `npm run ci:e2e -- async/tests/e2e/graphql-write-once`,
`npm run ci:test -- packages/transport-async/tests/manager` y `npm run ci:verify`.

## Deudas

Ninguna todavía.
