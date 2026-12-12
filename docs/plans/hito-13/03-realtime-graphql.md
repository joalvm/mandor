# Plan 03 — Realtime abre conexiones GraphQL y envía operaciones y suscripciones por ellas

> Escrito el 2026-12-09 al abrir H13. La vara, las órdenes para quien ejecuta y para quien evalúa
> están en el [README del hito](README.md) y obligan aquí. Usa lo que dejan el
> [plan 01](01-nucleo-graphql.md) y el [plan 02](02-request-graphql.md).

## Contexto

- Transportes: `packages/schema/src/connection/connection-transport.ts`
  (`CONNECTION_TRANSPORTS = ['websocket', 'socketio']`); el par transporte–esquema de url en
  `connection-url-schema.ts` y `url-for-transport.ts`; los grupos de ajustes por transporte en
  `connection-schema.ts:33-34` (`websocket`, `socketio`).
- El gestor (`packages/transport-async/src/manager/`): `client-of.ts` elige el cliente por tabla de
  transporte; `connection-requests.ts` define `SocketTransport`, `OpenConnectionRequest` y
  `SendConnectionRequest`; `connection-manager.ts` abre, envía, cierra y reintenta;
  `live-connection.ts` reemplaza el cliente al reconectar. `AsyncClient`
  (`client/async-client.ts`): cuatro operaciones y cuatro avisos. `WsClient` (`client/ws-client.ts`)
  marca con `ws`: subprotocolos, TLS, proxy, keepalive, tiempo de handshake.
- Actividad: `ActivityRecord` (`activity/activity-record.ts`), espejo campo a campo de
  `packages/ipc/src/ws/ws-activity.ts`; en la ventana, `apps/async/src/renderer/activity/lib/timeline-narrowing.ts`.
- Ventana: el transporte se elige dentro del diálogo de ajustes
  (`features/connections/components/dialog/SettingsConnectionSection.tsx`, tabla
  `TRANSPORT_SETTINGS`), lejos de la url. Se crea una conexión desde
  `components/sidebar/NewConnectionEntry.tsx`; la barra es `components/panel/ConnectionToolbar.tsx`;
  la marca de la pestaña `components/tab/ConnectionTransportMark.tsx`; el logo
  `components/transport/TransportLogo.tsx`; los nombres `lib/transport-labels.ts`. Un mensaje sale
  por la conexión activa (`lib/send-composer-message.ts`, `components/strip/ComposerFooter.tsx`), y
  `features/messages/MessageItemKind.tsx` entrega el mensaje a la conexión con `open`.
- main: `apps/async/src/main/ws/` (`ws.handlers.ts`, `resolve-ws-open.ts`, `resolve-ws-send.ts`,
  `socket-manager.ts`); preload `apps/async/src/preload/ws-bridge.ts`; el IPC comprueba el par
  transporte–esquema en `packages/ipc/src/ws/ws-open.ts`.
- `docs/specs/pendiente.md` tiene la fila «Suscripciones GraphQL: `graphql-ws` sobre el WebSocket
  que ya hay».

## Decisiones base

- **Transporte `graphql`**: un WebSocket (`ws:`, `wss:`) que habla `graphql-transport-ws` (el
  protocolo de `graphql-ws`) o el viejo `graphql-ws` (de `subscriptions-transport-ws`, archivado,
  que aún hablan servidores viejos). Ajuste `protocol`: `auto` (por defecto: ofrece los dos
  subprotocolos en el handshake, el moderno primero, y usa el que el servidor eligió) o uno fijo.
- **El mismo socket de siempre.** `GraphqlClient` envuelve un `WsClient`: TLS, proxy, cabeceras,
  keepalive, handshake y reconexión son los del WebSocket. No se usa `createClient` de
  `graphql-ws`: esconde los marcos, trae su propio reintento y no habla el protocolo viejo.
- **De `graphql-ws` solo el vocabulario** del protocolo moderno (`MessageType`, `CloseCode`,
  `parseMessage`, `stringifyMessage`), importado de `graphql-ws/client`, que no arrastra el
  servidor. El vocabulario viejo se escribe a mano en una tabla: no hay paquete vivo que lo tenga.
- **Abierta es confirmada.** El estado `open` de una conexión GraphQL llega con `connection_ack`,
  no con el socket.
- **Operación = item `kind: operation`** de la colección de Realtime, `{ graphql: GraphqlBlock }`,
  sin destino: sale por la conexión GraphQL activa, como un mensaje. Cada envío lleva un id UUID
  nuevo (el protocolo exige ids únicos por conexión; repetir uno cierra con 4409).
- **Las operaciones vivas son de la conexión, no del cliente**: viven en el gestor y, tras una
  reconexión, se reenvían con los mismos ids en cuanto llega el ack.
- **La introspección va por el socket** como una operación más; sus marcos no entran en la
  actividad; el resultado va a la misma caché (`graphqlSchemaKey(urlResuelta, entorno)`).
- **Un mensaje crudo en una conexión GraphQL sale tal cual**: sirve para probar un servidor.
- **`connectionParams` es JSON con `{{var}}`**, resuelto en main como el payload de un mensaje;
  si resuelto no es un objeto JSON, la conexión no abre y dice por qué.

```ts
// packages/schema/src/connection/graphql-options.ts
export type GraphqlProtocolChoice = 'auto' | 'graphql-transport-ws' | 'graphql-ws';
export type GraphqlOptions = {
    protocol: GraphqlProtocolChoice; // 'auto'
    connectionParams: string; // ''
    ackTimeoutMs: number; // 10_000; entero > 0
    schema?: string; // id de un esquema guardado; sin él, introspección
};
```

## No entra aquí

- GraphQL sobre SSE o sobre Socket.IO: fuera de H13.
- Exportar conexiones u operaciones GraphQL a AsyncAPI, Insomnia o Bruno: no tienen cómo
  describirlas; la fila del export lo dice.
- Que la CLI abra sockets: hoy no corre Realtime; no cambia.

## Librerías antes que código

| Pieza                            | Candidata                                                                        | Decisión                                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Protocolo `graphql-transport-ws` | `graphql-ws` 6.5.0, MIT, 2026-12-07; peers `graphql ^17`, `ws ^8` (los del repo) | Entra en `@mandor/transport-async`, solo su vocabulario. Su servidor (`graphql-ws/use/ws`) monta los tests y el e2e. |
| Protocolo viejo `graphql-ws`     | `subscriptions-transport-ws`                                                     | Descartada: archivada y sin releases. Tabla propia de siete mensajes.                                                |
| Socket                           | `ws` (ya en el repo, vía `WsClient`)                                             | Entra, sin cambios de versión.                                                                                       |

## Las dos apps

| Pieza                                       | Dónde vive                                | Quién la usa       |
| ------------------------------------------- | ----------------------------------------- | ------------------ |
| Transporte, cliente y gestor de operaciones | `@mandor/transport-async`                 | main de Realtime   |
| Ajustes `graphql`, item `operation`         | `@mandor/schema`                          | Realtime, CLI, MCP |
| Editor, documentación, selector de esquema  | `@mandor/graphql-editor` (planes 01 y 02) | Request y Realtime |
| Conexión, operación, actividad              | `apps/async/src/renderer/features/`       | Realtime           |

Lo de Realtime se queda en Realtime por la fila de diferencias que el hito escribe al cerrar: aquí
GraphQL es un transporte con operaciones sin destino; en Request, un request con destino.

## Criterios de entrada

Ningún paquete nuevo. `@mandor/graphql-editor` gana aquí su segundo consumidor.

### [x] Fase 1: El transporte GraphQL habla los dos protocolos sobre el WebSocket de siempre

**Objetivo.** El gestor abre una conexión GraphQL, negocia el protocolo, inicia y detiene
operaciones y las recupera al reconectar, con cada marco en la actividad.

```check
contains packages/schema/src/connection/connection-transport.ts "'graphql'"
file packages/schema/src/connection/graphql-options.ts
tested packages/schema/src/connection/graphql-options.ts
file packages/transport-async/src/graphql/graphql-protocol.ts
tested packages/transport-async/src/graphql/graphql-protocol.ts
file packages/transport-async/src/graphql/graphql-client.ts
tested packages/transport-async/src/graphql/graphql-client.ts
contains packages/transport-async/package.json "graphql-ws"
contains packages/transport-async/src/manager/client-of.ts "GraphqlClient"
contains packages/transport-async/src/manager/connection-manager.ts "startOperation"
contains packages/transport-async/src/activity/activity-record.ts "operationId"
contains packages/ipc/src/ws/ws-activity.ts "operationId"
```

**Cambios.**

- `@mandor/schema`: `graphql` en `CONNECTION_TRANSPORTS`; url `ws:`/`wss:` en
  `connection-url-schema.ts`; `url-for-transport.ts` lo lleva como al WebSocket;
  `graphql-options.ts` (el contrato de arriba, con sus defaults) y `graphql` en
  `connection-schema.ts` junto a `websocket` y `socketio`.
- `packages/transport-async/src/graphql/graphql-protocol.ts`: una tabla
  `Record<GraphqlProtocol, ProtocolSpeech>` (`GraphqlProtocol = 'graphql-transport-ws' | 'graphql-ws'`)
  que sabe escribir `init(params)`, `start(id, payload)`, `stop(id)`, `pong()`, `ping()` (solo el
  moderno) y `closing()` (`connection_terminate` en el viejo, nada en el moderno), y leer un marco
  a un evento normalizado:
  `ack | ping | pong | keepalive | next | error | complete | connection-error | unknown`, con su
  `operationId` cuando lo trae. Moderno: `parseMessage` y `stringifyMessage` de `graphql-ws/client`.
  Viejo: `connection_init`, `connection_ack`, `connection_error`, `ka`, `start`, `data` (→ `next`),
  `error`, `complete`, `stop`, `connection_terminate`, leídos con `JSON.parse` y validados a mano
  por campo. Un marco que no se entiende es `unknown`: se registra y no tumba nada.
- `packages/transport-async/src/graphql/graphql-client.ts`: `GraphqlClient`, que cumple
  `AsyncClient` y además expone el canal de operaciones `{ start(id, payload); stop(id) }`:
    - Abre el `WsClient` con los subprotocolos de `protocol` (`auto`: los dos, moderno primero).
      `WsClient` gana el subprotocolo negociado (lo que `ws` dice tras abrir).
    - Al abrir el socket manda `init` con los `connectionParams` ya resueltos y arranca la espera
      de `ackTimeoutMs`; sin ack a tiempo cierra con `CloseCode.ConnectionAcknowledgementTimeout`
      (4504) en los dos protocolos. Con ack, `state` pasa a `open`.
    - `ping` del servidor → `pong` en el acto. Con el Keepalive de la conexión encendido, el
      protocolo moderno manda su `ping` cada intervalo y cierra la línea si el `pong` tarda más
      que su espera; el protocolo viejo no tiene `ping` y vigila la línea con el ping del
      WebSocket. Ninguna opción propia: es la sección Keepalive de siempre.
    - Un cierre que el protocolo da por fatal (`4400`, `4401`, `4406`, `4409`, `4429`, `4500`, los
      del cliente y los estándar que no dicen «el servidor se fue») no se reintenta; `4403` y los
      tiempos de espera sí.
    - `send(data)` manda el texto tal cual.
    - `close()` manda `closing()` si el protocolo lo tiene y cierra con 1000.
- Gestor: `clientOf` devuelve, por la tabla de transportes, el cliente y, solo para `graphql`, su
  canal de operaciones. `LiveConnection` guarda las operaciones vivas (`id → payload`) fuera del
  cliente. `ConnectionManager` gana:

    ```ts
    startOperation(request: {
        connectionId: string;
        operationId: string;
        payload: { query: string; variables?: Record<string, unknown>; operationName?: string };
        origin?: string;
        /** Sus marcos no entran en la actividad (la introspección). */
        silent?: boolean;
    }): Promise<void>;
    stopOperation(request: { connectionId: string; operationId: string }): Promise<void>;
    ```

    Una conexión sin canal de operaciones responde con su error tipado (`connection-not-graphql`),
    sin preguntar el transporte. `complete` o `error` del servidor saca la operación de las vivas;
    `stopOperation` manda `stop` y la saca. Al volver a `open` tras una reconexión, se reenvía cada
    operación viva no silenciosa con su id; una silenciosa falla con `connection-lost`.

- `ActivityRecord` y su espejo en `@mandor/ipc` ganan
  `graphql?: { message: GraphqlFrameKind; operationId?: string }`, donde `GraphqlFrameKind` es el
  evento normalizado más `init`, `start`, `stop` y `terminate` para lo que sale.
- Tests node con recursos reales: un servidor `useServer` de `graphql-ws/use/ws` sobre un
  `WebSocketServer` de `ws` en un puerto libre, y un servidor viejo escrito en `tests/support/`.
  Casos: `auto` contra servidor moderno, viejo y de los dos; ack; ack que no llega (4504);
  suscripción con varios `next` y `complete`; `stop`; error de una operación; ping → pong; `ka`
  marcado como keepalive; reconexión que reenvía con los mismos ids; mensaje crudo; cierre 4403
  del servidor con su código y motivo; marco basura. Cobertura 100 %.

- `apps/async` e `interop-core`: cada tabla por transporte (etiqueta, logo y tono, secciones y filas
  de ajustes, opciones de apertura, esquema por defecto, evento de envío, `DIALABLE`, tipo de
  esquema del esquema de salida) gana su entrada, que el tipo exige para compilar. `DIALABLE` queda
  en `false` hasta la fase 2, y las filas de ajustes y el tono del logo se rehacen en la fase 3.

**No hacer.** Ni main, ni IPC de operaciones, ni interfaz.

**Cierre.** `npm run ci:test -- packages/schema packages/transport-async packages/ipc`,
`npm run ci:check` sobre lo tocado, `npm run plans`.

### [x] Fase 2: main abre conexiones GraphQL, resuelve sus parámetros, envía operaciones y pide el esquema por el socket

**Objetivo.** La ventana de Realtime abre una conexión GraphQL, inicia y detiene operaciones y
pide la introspección, todo por su puente.

```check
contains packages/ipc/src/ws/ws-open.ts "graphql"
file packages/ipc/src/ws/ws-operation-start.ts
tested packages/ipc/src/ws/ws-operation-start.ts
file packages/ipc/src/ws/ws-operation-stop.ts
tested packages/ipc/src/ws/ws-operation-stop.ts
file packages/ipc/src/ws/ws-graphql-schema.ts
tested packages/ipc/src/ws/ws-graphql-schema.ts
file apps/async/src/main/ws/introspect-over-socket.ts
tested apps/async/src/main/ws/introspect-over-socket.ts
contains apps/async/src/main/ws/ws.handlers.ts "registerWsGraphqlHandlers"
file apps/async/src/main/ws/ws-graphql.handlers.ts
tested apps/async/src/main/ws/ws-graphql.handlers.ts
contains apps/async/src/main/ws/ws-graphql.handlers.ts "wsOperationStart"
contains apps/async/src/preload/ws-bridge.ts "operationStart"
```

**Cambios.**

- `ws-open.ts`: el grupo `graphql` y el par `graphql`–`ws(s)`.
- `ws-operation-start.ts` (`{ connectionId, operationId, block: GraphqlBlock, origin? }`, como
  viene de la pantalla, `{{var}}` incluido), `ws-operation-stop.ts`, y `ws-graphql-schema.ts` con
  `read` (la caché, sin red) e `introspect`, que reciben la url escrita y el entorno como recibe
  `ws-open`.
- `resolve-ws-open.ts`: resuelve `connectionParams` contra el entorno de la conexión, con la misma
  función y la misma guarda de secretos que el payload de un mensaje; si no queda un objeto JSON →
  `graphql-connection-params-invalid`, con texto i18n, y no se abre.
- `resolve-ws-operation.ts`: resuelve solo las variables del bloque (la query va como se escribió,
  igual que en Request) y arma el payload con `graphqlOperationRequest` de `@mandor/graphql`, que
  deja pasar las suscripciones; si no se leen, el envío falla con `bad-request`, el código de
  `GraphqlPayloadError` y de `OperationError`.
- `introspect-over-socket.ts`: con la conexión abierta, inicia una operación silenciosa con
  `INTROSPECTION_QUERY`, espera su `next` (un marco de más de `MAX_SCHEMA_BYTES` es
  `graphql-schema-too-large`), lo convierte con `schemaOf` y lo guarda con
  `writeGraphqlSchemaCache` bajo `graphqlSchemaKey(urlResuelta, entorno)`. Sin conexión abierta →
  `ws-send-failed`, el código de un socket que no está abierto. La url resuelta solo entra al hash.
- `ws-graphql.handlers.ts` (lo registra `ws.handlers.ts`) y `ws-bridge.ts`: `operationStart`,
  `operationStop`, `readGraphqlSchema`, `introspectGraphqlSchema`.
- Tests node de los handlers contra el servidor real de la fase 1: un secreto de `connectionParams`
  llega al servidor y no aparece en ningún archivo ni en la caché; parámetros inválidos; la
  introspección deja la caché y no deja marcos en la actividad.

**No hacer.** Interfaz.

**Cierre.** `npm run ci:test -- packages/ipc apps/async/tests/unit-node`, `npm run ci:check` sobre
lo tocado, `npm run plans`.

### [x] Fase 3: Una conexión elige su transporte junto a la url y se crea de cualquiera de los tres

**Objetivo.** El transporte se ve y se cambia en la barra de la conexión, una conexión GraphQL se
configura en su grupo de ajustes, y «Nueva conexión» ofrece los tres.

```check
file apps/async/src/renderer/features/connections/components/panel/TransportSelect.tsx
tested apps/async/src/renderer/features/connections/components/panel/TransportSelect.tsx
contains apps/async/src/renderer/features/connections/components/panel/ConnectionToolbar.tsx "TransportSelect"
absent apps/async/src/renderer/features/connections/components/dialog/SettingsConnectionSection.tsx "messages('transportHelp')"
file apps/async/src/renderer/features/connections/components/dialog/GraphqlSettingsRows.tsx
tested apps/async/src/renderer/features/connections/components/dialog/GraphqlSettingsRows.tsx
contains apps/async/src/renderer/features/connections/components/sidebar/NewConnectionEntry.tsx "CONNECTION_TRANSPORTS"
contains apps/async/src/renderer/features/connections/lib/transport-labels.ts "graphql"
contains apps/async/package.json "@mandor/graphql-editor"
```

**Cambios.**

- `TransportSelect.tsx` en `ConnectionToolbar.tsx`, a la izquierda de la url: WebSocket,
  Socket.IO, GraphQL. Cambiar mueve la url con `urlForTransport`, como hoy en el diálogo, de donde
  la fila del transporte sale.
- `GraphqlSettingsRows.tsx` en `TRANSPORT_SETTINGS`, con `SettingRow`: protocolo (`Select`: Auto,
  `graphql-transport-ws`, `graphql-ws`), `connectionParams` (el `CodeEditor` JSON de `@mandor/ui`,
  con `{{var}}` como en un payload), espera del ack, intervalo de ping (dice que aplica solo al
  protocolo moderno) y `SchemaSourcePicker` de `@mandor/graphql-editor`.
- `NewConnectionEntry.tsx`: «Nueva conexión» abre un menú con los tres transportes, en el orden de
  `CONNECTION_TRANSPORTS`; la conexión nace con ese transporte y su esquema de url.
- `transport-labels.ts`, `TransportLogo.tsx` y `ConnectionTransportMark.tsx`: GraphQL con el glifo
  y el tono del plan 02.
- Estado de una conexión GraphQL: «Conectando» hasta el ack; un cierre con código se explica con
  una tabla `código → texto i18n` (`apps/async/src/renderer/features/connections/lib/graphql-close-reasons.ts`)
  para 4400, 4401, 4403, 4406, 4408, 4409, 4429, 4500 y 4504, leídos de `CloseCode`; otro código,
  el texto genérico con el número y el motivo que mandó el servidor.
- `apps/async/package.json` gana `@mandor/graphql-editor` en `devDependencies`.

**No hacer.** Operaciones (fase 4).

**Cierre.** `npm run ci:test -- apps/async/tests/unit-dom`, `npm run ci:check` sobre lo tocado,
`npm run plans`. Con `npm run dev:async` contra un servidor `graphql-ws`: crear una conexión
GraphQL desde el menú, conectar, ver el ack; cambiar de transporte en la barra; claro y oscuro.

### [ ] Fase 4: Una operación GraphQL se guarda en la colección y sale por la conexión activa, con su actividad agrupada

**Objetivo.** El usuario escribe o arma una query, mutación o suscripción, la envía por una conexión
GraphQL, ve sus respuestas juntas y la detiene.

```check
file packages/schema/src/operation/operation-item-schema.ts
tested packages/schema/src/operation/operation-item-schema.ts
exports @mandor/schema OPERATION_ITEM_KIND
file apps/async/src/renderer/features/operations/OperationItemKind.tsx
tested apps/async/src/renderer/features/operations/OperationItemKind.tsx
contains apps/async/src/renderer/app/AsyncTabKinds.tsx "OperationItemKind"
contains apps/async/src/renderer/activity/lib/timeline-narrowing.ts "operationId"
```

**Cambios.**

- `packages/schema/src/operation/`: `operation-item.ts`, `operation-item-schema.ts`
  (`{ graphql: GraphqlBlock; description?: string }`), `operation-item-kind.ts`
  (`OPERATION_ITEM_KIND = 'operation'`).
- `apps/async/src/renderer/features/operations/`: `OperationItemKind.tsx` montado en
  `AsyncTabKinds.tsx` (glifo `graphql`, `newLabel` `newGraphqlOperation`: es «Nueva operación
  GraphQL», en «New GraphQL operation»). `open` entrega la operación al compositor de la conexión
  activa si es GraphQL, como hace `MessageItemKind` con un mensaje; si no, abre su propia pestaña.
- Compositor: en una conexión GraphQL, el compositor es `GraphqlEditor` con la query y sus
  variables, `SchemaDocs` y la vista del esquema (guardado o introspección por
  `ws-graphql-schema`, con un hook de Realtime que hace lo que `useGraphqlSchema` hace en Request).
  Un mensaje crudo se sigue pudiendo enviar.
- Enviar desde la pestaña de una operación: si la conexión activa es GraphQL, por ella; si no, el
  botón abre un menú con las conexiones GraphQL del workspace (las abiertas primero; una cerrada se
  abre y la operación sale tras el ack) y «Nueva conexión GraphQL». Nunca deshabilitado.
- Actividad: cada marco GraphQL lleva el nombre de su operación (o «Operación anónima»); un filtro
  estrecha la línea de tiempo a una operación (`timeline-narrowing.ts`, por `operationId`); los
  keepalive se ocultan por defecto con un filtro que los muestra; sobre la línea de tiempo, la
  lista de operaciones vivas de la conexión, cada una con «Detener» (`operationStop`). Estados en
  gris neutro, sin acento.
- Tests jsdom: entrega a la conexión activa; menú de conexiones; detener; filtro por operación;
  keepalive oculto.

**No hacer.** Formatos, CLI y MCP (fase 5).

**Cierre.** `npm run ci:test -- packages/schema apps/async/tests/unit-dom`, `npm run ci:check`
sobre lo tocado, `npm run plans`. Con `npm run dev:async`: una suscripción recibe varios `next`, se
detiene y el servidor recibe `complete`; una query devuelve su `next` y su `complete`.

### [ ] Fase 5: El bundle, los formatos, la CLI y el MCP conocen la conexión y la operación GraphQL

**Objetivo.** Lo GraphQL de Realtime viaja en el bundle de Mandor, los formatos que no lo
describen lo dicen, y un agente crea conexiones y operaciones GraphQL.

```check
matches apps/cli/src/mcp /create_graphql_operation/
matches apps/cli/src/mcp /update_graphql_operation/
contains apps/cli/skill/mandor/SKILL.md "create_graphql_operation"
matches packages/interop-formats/src/asyncapi /graphql/
```

**Cambios.**

- Bundle de Mandor: ida y vuelta de una conexión con su grupo `graphql` y de un item `operation`,
  con test.
- Export a AsyncAPI, Insomnia y Bruno: una conexión GraphQL o una operación no sale; su fila en el
  diálogo de export lo dice con un texto i18n. Nada de informe aparte.
- MCP: `create_connection` y `update_connection` aceptan el transporte `graphql` y su grupo;
  `create_graphql_operation` y `update_graphql_operation` con la forma de `create_message` y
  `update_message`; `get_item` y `list_items` devuelven el tipo `operation`.
- Skill `apps/cli/skill/mandor/SKILL.md`: la conexión GraphQL, el archivo `kind: operation` y las
  herramientas nuevas.

**No hacer.** Que la CLI abra sockets.

**Cierre.** `npm run ci:test -- packages/interop-formats packages/interop-core apps/cli`,
`npm run ci:check` sobre lo tocado, `npm run plans`.

### [ ] Fase 6: Un e2e recorre la conexión GraphQL con los dos protocolos

**Objetivo.** Lo de las fases anteriores se prueba en la app empaquetada contra servidores reales
de los dos protocolos.

```check
file apps/async/tests/e2e/graphql-connection.spec.ts
contains apps/async/tests/e2e/graphql-connection.spec.ts "graphql-transport-ws"
contains apps/async/tests/e2e/graphql-connection.spec.ts "connection_ack"
```

**Cambios.** `apps/async/tests/e2e/graphql-connection.spec.ts`, con un servidor `useServer` de
`graphql-ws/use/ws` (esquema con una suscripción que cuenta) y el servidor viejo de los tests de
la fase 1, montados como los servidores de los e2e de hoy:

- Crear una conexión GraphQL desde «Nueva conexión», conectar: `auto` habla el moderno.
- `connectionParams` con un `{{token}}` del entorno: el servidor lo recibe en su `onConnect`; con
  uno que el servidor rechaza, el estado explica el cierre 4403.
- Pedir el esquema, escribir una suscripción con sugerencias, enviarla, ver varias respuestas
  agrupadas, detenerla: el servidor recibe `complete`.
- Guardar la operación en la colección y enviarla desde su pestaña por el menú de conexiones.
- Contra el servidor viejo con `auto`: habla `graphql-ws` y la misma suscripción funciona.

**No hacer.** Nada de Request.

**Cierre.** `npm run ci:e2e -- graphql`, `npm run ci:verify` (cierre del plan y del hito),
`npm run plans`.

## Evaluación

Para quien evalúa este plan, además del README del hito:

- **Primero el protocolo** (prioridad 3), con la especificación al lado (`PROTOCOL.md` de
  `graphql-ws` y el `PROTOCOL.md` archivado de `subscriptions-transport-ws`): orden init → ack →
  subscribe; nada sale antes del ack; ids únicos y reutilizados solo al reconectar; `pong` a cada
  `ping`; `complete` al detener en el moderno y `stop` en el viejo; `connection_terminate` al
  cerrar el viejo; códigos de cierre leídos de `CloseCode`, no escritos a mano.
- **Secretos** (prioridad 2): `connectionParams` y variables resueltos solo en memoria y en el
  socket; nunca en el repo, la caché o un log; la url resuelta solo en el hash.
- **Reconexión**: qué pasa con una operación viva, con una silenciosa y con una detenida durante
  el corte.
- **Fronteras**: `transport-async` sigue siendo hoja; ninguna rama por transporte fuera de las
  tablas; el canal de operaciones existe solo donde el transporte lo da.
- **Actividad y memoria**: la introspección no llena la actividad; una suscripción de horas no
  crece sin techo (los límites del búfer de actividad de hoy siguen valiendo).
- **Interfaz**: la barra con el transporte no se parte en dos líneas; el menú de conexiones nunca
  está vacío ni deshabilitado; los textos de cierre son claros.

## Deudas

Ninguna todavía.
