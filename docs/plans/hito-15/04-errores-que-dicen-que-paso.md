# Plan 04 — Un error dice qué pasó y qué hacer

## Contexto

- **«The operation received invalid data.» tapa cinco causas.**
  `apps/async/src/main/ws/socket-attempt.ts` (`CODE_OF_CLASS`) manda `GraphqlPayloadError` y
  `OperationError` a `bad-request`. Detrás hay: variables que no son un objeto JSON
  (`reason: 'variables'`), query con error de sintaxis (`'syntax'`), operación enviada por una
  conexión que no habla GraphQL (`'connection-not-graphql'`), y operación rechazada por el
  servidor (`'rejected'`). El runner hace lo mismo:
  `packages/runner/src/request/failure-of-send.ts` contesta `bad-request` a todo
  `GraphqlPayloadError`.
- **El mensaje de suscripción nombra una pieza interna.**
  `packages/graphql/src/request/graphql-operation-request.ts:102`:
  `'Subscriptions are not sent from Sync'`. «Sync» es el nombre interno de Mandor Request. El
  texto sale en la ventana, en la terminal de la CLI, en el JSON, en JUnit y en el MCP.
- **Una dirección con esquema equivocado no dice cuál vale.**
  `packages/transport-async/src/url/assert-socket-url.ts` lanza
  `SocketUrlError('refused the scheme … for …')`. Ninguna tabla de códigos lo nombra
  (`socket-attempt.ts` no lo importa): llega como fallo genérico. La regla de seguridad (cada
  transporte con sus esquemas, validado en main) es correcta y se queda.
- **Un envío cortado después de escribir no avisa de que pudo aplicarse.**
  `failure-of-send.ts` manda `closed` a `request-closed` («The server closed the connection
  before it answered.») y `timeout-total` a `request-timeout`, igual para un GET que para un
  POST o una mutación.

## Decisiones base

- **Un código por causa.** El código elige la frase traducida; el detalle (línea y columna de un
  error de sintaxis) sigue viajando como mensaje del fallo.
- **El paquete `graphql` no nombra apps.** Su mensaje dice el hecho («over HTTP»). Quien nombra
  «Mandor Realtime» es el texto traducido del código.
- **«Pudo aplicarse» solo cuando pudo.** Métodos fuera de GET, HEAD y OPTIONS, o una mutación
  GraphQL, con razón `closed` o `timeout-total`. Un `timeout-connect` no envió nada. Una query
  GraphQL por POST no escribe.
- **Nada se bloquea.** Ningún campo en rojo ni botón apagado: el error aparece al intentar, como
  hoy.

## No entra aquí

- Los códigos `graphql-schema-closed` (plan 03) y el marco `lost` (plan 01).
- Reintentar solo un envío cortado: lo decide el usuario.
- Traducir los mensajes de la CLI: la CLI habla inglés.

## Librerías antes que código

| Pieza            | Candidata | Decisión                                     |
| ---------------- | --------- | -------------------------------------------- |
| Tabla de códigos | ninguna   | Tablas tipadas que ya existen, con más filas |

El plan no añade dependencias.

## Las dos apps

| Pieza                                                                           | Dónde vive                                  | Quién la usa                                              |
| ------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------- |
| Códigos nuevos y sus textos                                                     | `packages/ipc`, `packages/i18n`             | Las dos apps, CLI y MCP                                   |
| Códigos de `GraphqlPayloadError`                                                | `packages/runner`, `apps/async/src/main/ws` | Request, CLI, MCP y Realtime                              |
| `ws-url-scheme`, `graphql-connection-not-graphql`, `graphql-operation-rejected` | `apps/async/src/main/ws`                    | Solo Realtime: fila «GraphQL» (sockets)                   |
| Resultado incierto                                                              | `packages/runner`                           | Request, CLI y MCP: Realtime lo dice con `lost` (plan 01) |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: Cada causa de un GraphQL que no sale tiene su código y su frase

**Objetivo.** Variables rotas, sintaxis rota y suscripción por HTTP contestan cada una con su
código, en la ventana de las dos apps, en la CLI y en el MCP.

```check
contains packages/ipc/src/result/error-code.ts "graphql-variables-invalid"
contains packages/ipc/src/result/error-code.ts "graphql-query-syntax"
contains packages/ipc/src/result/error-code.ts "graphql-subscription-over-http"
absent packages/graphql/src/request/graphql-operation-request.ts "not sent from Sync"
contains packages/runner/src/request/failure-of-send.ts "graphql-subscription-over-http"
contains packages/runner/src/request/failure-of-send.ts "graphql-query-syntax"
contains packages/i18n/src/lang/en/errors.json "graphql-subscription-over-http"
contains packages/i18n/src/lang/es/errors.json "graphql-subscription-over-http"
```

**Cambios.**

- `packages/ipc/src/result/error-code.ts`: `graphql-variables-invalid`, `graphql-query-syntax`,
  `graphql-subscription-over-http`.
- `packages/graphql/src/request/graphql-operation-request.ts:102`: mensaje «Subscriptions are
  sent over a socket, not over HTTP».
- `packages/runner/src/request/failure-of-send.ts`: tabla tipada
  `Record<GraphqlPayloadError['reason'], ErrorCode>` (`variables`, `syntax`, `subscription`) en
  lugar del `bad-request` fijo.
- `apps/async/src/main/ws/socket-attempt.ts`: `GraphqlPayloadError` usa la misma tabla. Si las
  dos tablas quedan iguales, vive una sola vez en `packages/graphql`
  (`packages/graphql/src/request/graphql-payload-error.ts` no puede importar `@mandor/ipc`:
  frontera de paquetes puros; entonces la tabla vive en `packages/runner` y Realtime la importa
  de ahí, como ya importa `AuthTokenError`).
- `packages/i18n/src/lang/{en,es}/errors.json`:
    - `graphql-variables-invalid`: «The variables must be a JSON object.» / «Las variables deben
      ser un objeto JSON.»
    - `graphql-query-syntax`: «The query has a syntax error.» / «La query tiene un error de
      sintaxis.»
    - `graphql-subscription-over-http`: «A subscription runs over a socket. Open it in Mandor
      Realtime.» / «Una suscripción va por un socket. Ábrela en Mandor Realtime.»
- `npm run i18n`.
- Tests: `packages/runner/tests/request/failure-of-send.test.ts` (un caso por razón),
  `apps/async/tests/unit-node/main/ws/` (el test de `socket-attempt` o el de
  `operation-sockets`), `packages/graphql/tests/request/graphql-operation-request.test.ts`
  (mensaje nuevo), y los tests de la CLI que hoy esperan el texto viejo
  (`apps/cli/tests/unit-node/`, buscar «not sent from Sync»).

**No hacer.** Quitar `bad-request`: sigue valiendo para un request IPC mal formado.

**Cierre.** `npm run ci:test -- packages/graphql/tests packages/runner/tests/request apps/async/tests/unit-node/main/ws apps/cli/tests/unit-node packages/ipc/tests packages/i18n/tests`
y `npm run ci:check -- packages/graphql packages/runner packages/ipc packages/i18n apps/async/src/main/ws apps/cli`.

### [x] Fase 2: Una operación que el socket no puede llevar dice por qué

**Objetivo.** Operación por una conexión que no es GraphQL y operación rechazada por el servidor
tienen su código; la conexión perdida usa el que ya existe.

```check
contains packages/ipc/src/result/error-code.ts "graphql-connection-not-graphql"
contains packages/ipc/src/result/error-code.ts "graphql-operation-rejected"
contains apps/async/src/main/ws/socket-attempt.ts "graphql-operation-rejected"
contains packages/i18n/src/lang/en/errors.json "graphql-connection-not-graphql"
contains packages/i18n/src/lang/es/errors.json "graphql-operation-rejected"
```

**Cambios.**

- `packages/ipc/src/result/error-code.ts`: los dos códigos.
- `apps/async/src/main/ws/socket-attempt.ts`: `OperationError` sale de `CODE_OF_CLASS` y pasa
  por una tabla tipada por su razón: `connection-not-graphql` →
  `graphql-connection-not-graphql`; `rejected` → `graphql-operation-rejected`;
  `connection-lost` → `ws-connection-lost`. La unión de razones de `OperationError`
  (`packages/transport-async/src/manager/operation-error.ts`) es la clave del `Record`: una
  razón nueva sin fila no compila.
- `packages/i18n/src/lang/{en,es}/errors.json`: «This connection does not speak GraphQL.» /
  «Esta conexión no habla GraphQL.»; «The server rejected the operation.» / «El servidor
  rechazó la operación.» `npm run i18n`.
- Tests en `apps/async/tests/unit-node/main/ws/`: un caso por razón.

**No hacer.** Cambiar las razones del transporte.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-node/main/ws packages/ipc/tests packages/i18n/tests`
y `npm run ci:check -- apps/async/src/main/ws packages/ipc packages/i18n`.

### [ ] Fase 3: Una dirección con esquema equivocado dice cuáles valen

**Objetivo.** Abrir `http://…` como WebSocket, o `ws://…` como Socket.IO, contesta con los
esquemas que acepta cada tipo de conexión. La validación en main no cambia.

```check
contains packages/ipc/src/result/error-code.ts "ws-url-scheme"
matches apps/async/src/main/ws /ws-url-scheme/
contains packages/i18n/src/lang/en/errors.json "ws-url-scheme"
contains packages/i18n/src/lang/es/errors.json "ws-url-scheme"
matches apps/async/tests/unit-node/main/ws /ws-url-scheme/
```

**Cambios.**

- `packages/ipc/src/result/error-code.ts`: `ws-url-scheme`.
- `apps/async/src/main/ws/socket-attempt.ts`: `SocketUrlError` (exportado por
  `@mandor/transport-async`; si no lo está, se exporta) entra en `CODE_OF_CLASS` con ese
  código. Se comprueba siguiendo `gate.assertUrl` desde
  `apps/async/src/main/ws/resolve-ws-open.ts` que el error llega a `socketAttempt`; si lo
  atrapa antes otra capa, la fila va ahí.
- `packages/i18n/src/lang/{en,es}/errors.json`: «This address does not fit the connection type:
  WebSocket and GraphQL take ws:// or wss://; Socket.IO takes http:// or https://.» / «Esta
  dirección no encaja con el tipo de conexión: WebSocket y GraphQL usan ws:// o wss://;
  Socket.IO usa http:// o https://.» `npm run i18n`.
- Tests: `apps/async/tests/unit-node/main/ws/resolve-ws-open-guard.test.ts` o
  `ws-open.handlers.test.ts`: `http://` como `websocket` → `ws-url-scheme`; `ws://` como
  `socketio` → `ws-url-scheme`; `file://` → `ws-url-scheme` y nada llega al socket.

**No hacer.** Corregir el esquema por el usuario (`http` → `ws`). Aflojar
`assert-socket-url.ts`.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-node/main/ws packages/ipc/tests packages/i18n/tests`
y `npm run ci:check -- apps/async/src/main/ws packages/ipc packages/i18n`.

### [ ] Fase 4: Un envío que escribe y se corta avisa de que pudo aplicarse

**Objetivo.** Un POST, PUT, PATCH, DELETE o una mutación GraphQL que termina en corte o en
tiempo agotado tras conectar dice que el servidor pudo aplicar el cambio. Un GET no.

```check
contains packages/ipc/src/result/error-code.ts "request-closed-unsure"
contains packages/ipc/src/result/error-code.ts "request-timeout-unsure"
contains packages/runner/src/request/failure-of-send.ts "request-closed-unsure"
file packages/runner/src/request/writes-of.ts
tested packages/runner/src/request/writes-of.ts
contains packages/i18n/src/lang/en/errors.json "request-timeout-unsure"
contains packages/i18n/src/lang/es/errors.json "request-closed-unsure"
```

**Cambios.**

- `packages/ipc/src/result/error-code.ts`: `request-closed-unsure`, `request-timeout-unsure`.
- `packages/runner/src/request/writes-of.ts` (nuevo, puro): `writesOf(request): boolean`.
  Falso para GET, HEAD y OPTIONS. Para un cuerpo GraphQL decide `runOperationKind`
  (`@mandor/graphql`, plan 01): solo `mutation` escribe; documento ilegible → verdadero. El
  resto de métodos, verdadero.
- `packages/runner/src/request/failure-of-send.ts`: recibe si el request escribe. Con razón
  `closed` o `timeout-total` y escritura, contesta el código `-unsure`. `timeout-connect` no
  cambia. Quien llama (`send-item.ts` y los demás llamadores de `failureOfSend`) pasa
  `writesOf(request)`.
- `packages/i18n/src/lang/{en,es}/errors.json`:
    - `request-closed-unsure`: «The connection closed before the answer came. The server may
      have applied the change: check before you send again.» / «La conexión se cerró antes de
      la respuesta. El servidor pudo aplicar el cambio: compruébalo antes de enviar otra vez.»
    - `request-timeout-unsure`: lo mismo con «The request ran out of time…» / «Se agotó el
      tiempo…».
- `npm run i18n`.
- Tests: `packages/runner/tests/request/writes-of.test.ts` (cada método; GraphQL query,
  mutation, subscription, ilegible) y `failure-of-send.test.ts` (matriz razón × escribe). Con
  el servidor de `packages/transport-sync/tests/support/http-server.ts`: un POST al que el
  servidor corta tras leer el cuerpo → `request-closed-unsure`; el mismo con GET →
  `request-closed`.
- `docs/specs/mandor.md` §CLI: los dos códigos en la lista de lo que un paso puede decir, si la
  sección enumera códigos; si no, sin cambio.

**No hacer.** Reintentar el envío. Diálogo de confirmación al reenviar.

**Cierre.** `npm run ci:test -- packages/runner/tests/request packages/ipc/tests packages/i18n/tests apps/sync/tests/unit-node`
y `npm run ci:verify`. Con `npm run dev:sync`: POST a un servidor que corta tras recibir: la
respuesta dice que el cambio pudo aplicarse.

## Deudas

Ninguna todavía.
