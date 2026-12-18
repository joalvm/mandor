# Plan 05 — Socket.IO sale y llega como es: JSON como objeto, eventos completos, ACK cierto y ajustes que aplican

## Contexto

Socket.IO no manda tramas de texto: manda un nombre y una lista de argumentos tipados. El cliente
de Mandor lo trata como WebSocket con nombre, y por eso pierde cosas. Reproducido en la
auditoría del producto (A4, C3 y los dos primeros puntos de C6; tabla en el [README](README.md)).

- **Un payload JSON sale como texto.** `packages/transport-async/src/client/socketio-client.ts:91`
  hace `this.socket.emit(send.event, data)` con `data: string`. El servidor recibe
  `'{"id":1}'`, una cadena, donde cualquier cliente de Socket.IO manda el objeto `{ id: 1 }`. Un
  handler que lee `payload.id` recibe `undefined`. De entrada es al revés y está bien: un objeto
  que llega se pinta como su JSON (línea 237).
- **Un evento sin argumentos no existe.** `messageOf` (línea 222) lee `raw.at(0)`; si es
  `undefined` devuelve `undefined` y `onAny` (68–74) no informa de nada. `socket.emit('tick')` no
  aparece en la actividad.
- **De varios argumentos solo se ve el primero.** El mismo `raw.at(0)`.
- **Un ACK sin datos se registra como agotado.** El callback de la línea 98 pasa por `messageOf`:
  un `ack()` sin argumentos no informa, la espera de
  `packages/transport-async/src/manager/ack-waiting.ts:54` vence y la actividad dice
  `timedOut`. El servidor confirmó.
- **Un ACK que llega tarde queda suelto.** Al vencer, `armAck` borra la espera (línea 55). La
  respuesta que llega después no encuentra a quién cerrar (`settleAck` devuelve `undefined`) y
  sale como una entrada sin tiempo, después de un agotado que ya no es verdad.
- **El diálogo ofrece un latido que Socket.IO no usa.**
  `apps/async/src/renderer/features/connections/components/dialog/ConnectionSettingsDialog.tsx:98–103`
  da a Socket.IO las `SHARED_SECTIONS`, con `keepalive`. `packages/transport-async/src/manager/client-of.ts`
  solo se lo pasa al cliente WebSocket: en Socket.IO el latido lo negocia Engine.IO.
- **El límite de tamaño solo aplica con transporte WebSocket.**
  `packages/transport-async/src/client/socketio-dial.ts:165` entrega `maxPayload`, que limita la
  trama de Engine.IO. Con `polling` un evento mayor entra entero. El texto del ajuste
  (`connections.json:97`, `maximumMessageSizeHelp`) promete el cierre en los dos.

El primer hallazgo de C2 (namespace y query) ya se cerró en el commit `e6c187a5`: no entra.

## Decisiones base

- **Un payload de tipo JSON sale como el valor que significa.** Es lo que hace todo cliente de
  Socket.IO. Se interpreta después de resolver las variables, en el cliente del transporte. Si el
  texto resuelto no es JSON, sale como texto: nada se bloquea. Sin ajuste nuevo.
- **La actividad sigue guardando texto.** Un evento de varios argumentos se guarda como el JSON
  de la lista y lleva la cuenta en un campo opcional `args`; uno sin argumentos lleva `args: 0` y
  texto vacío. El campo ausente significa uno, que es lo que dicen las grabaciones ya escritas:
  no hay migración.
- **Un argumento binario dentro de una lista se escribe como `"[binary · N bytes]"`.** El evento
  de un solo argumento binario sigue como hoy, con sus bytes. Una lista con bytes dentro es rara,
  y un formato propio para llevarlos pediría un lector propio.
- **El ACK se cierra porque el servidor llamó al callback, no porque trajo datos.**
- **Un ACK tardío se enlaza y se marca.** El gestor recuerda las últimas 64 esperas vencidas de
  cada conexión. La respuesta que llega para una de ellas lleva `late: true` y el tiempo real.
- **Un ajuste que no cambia nada no se ofrece.** La sección de latido sale del diálogo de
  Socket.IO; los valores guardados se conservan en el archivo, por si la conexión vuelve a
  WebSocket.
- **El límite de tamaño se aplica por evento, ya decodificado**, igual en `polling` y en
  `websocket`, y termina como en WebSocket: cierre con la causa `too-large` del
  [plan 04](04-conexion-de-realtime.md).

## No entra aquí

- Componer un evento con varios argumentos: hoy nadie lo pidió y el editor es uno. Se recibe y se
  muestra entero.
- Responder al ACK que pide el servidor: el callback que llega al final de la lista se descarta,
  como hoy.
- Mostrar el transporte negociado o el latido de Engine.IO: información, no un fallo.
- El adaptador de Socket.IO v2: usa el mismo `messageOf`; sus pruebas entran en cada fase.

## Librerías antes que código

| Pieza                    | Candidata                         | Decisión                                          |
| ------------------------ | --------------------------------- | ------------------------------------------------- |
| Enviar un objeto         | `socket.io-client` (ya instalada) | `emit` ya serializa objetos: basta dárselo        |
| Leer el JSON del payload | `JSON.parse` del runtime          | El texto ya salió de `wireJson`: es JSON estricto |
| Medir un evento          | `Buffer.byteLength` del runtime   | Sin dependencia                                   |

El plan no añade dependencias.

## Las dos apps

| Pieza                       | Dónde vive                      | Quién la usa |
| --------------------------- | ------------------------------- | ------------ |
| Cliente y esperas de ACK    | `packages/transport-async/src/` | Realtime     |
| Contrato del envío          | `packages/ipc/src/ws/`          | Realtime     |
| Fila de actividad y diálogo | `apps/async/src/renderer/`      | Realtime     |

Solo Realtime: Request no habla Socket.IO (tabla de apps de [`mandor.md`](../../specs/mandor.md)).

## Criterios de entrada

Nada nuevo aspira a `packages/`. Los campos `args` y `late` entran en tipos que ya existen.
Prerrequisito: [plan 04](04-conexion-de-realtime.md) fusionado (la fase 4 usa su causa
`too-large` y toca el mismo gestor).

### [x] Fase 1: Un payload JSON sale como objeto

**Objetivo.** Un evento de Socket.IO con payload JSON llega al servidor como objeto, lista,
número o lo que el JSON diga.

```check
contains packages/ipc/src/ws/ws-send.ts "asJson"
contains packages/transport-async/src/client/async-client.ts "json?: boolean"
contains packages/transport-async/src/client/socketio-client.ts "send.json"
contains packages/transport-async/tests/client/socketio-client-payload.test.ts "leaves as the value it means"
```

**Cambios.**

- `packages/ipc/src/ws/ws-send.ts`: `wsSendRequestSchema` gana
  `asJson: z.boolean().optional()`, con su comentario: el payload se escribió como JSON, y un
  transporte de argumentos tipados envía el valor.
- Ventana: quien arma un `WsSendRequest` lo marca cuando el tipo del payload es `json`.
  `apps/async/src/renderer/features/connections/lib/send-composer-message.ts:54` y todo otro
  llamador de `asyncBridge.ws.send` (buscar esa llamada en `apps/async/src/renderer`). El envío
  por nombre de item, que resuelve en main (`ws-send-named.handlers.test.ts` cubre su handler),
  lee el `payloadType` del item y marca igual.
- Main: `apps/async/src/main/ws/socket-manager.ts:57`, `SocketSendRequest` gana
  `json?: boolean | undefined`; `resolve-ws-send.ts:44–51` lo copia de `input.asJson`.
- `packages/transport-async/src/client/async-client.ts:33`: `AsyncClientSend` gana
  `json?: boolean | undefined`. `packages/transport-async/src/manager/ack-waiting.ts:30–39` lo
  copia de la petición en los dos `send` que arma.
- `packages/transport-async/src/client/socketio-client.ts`: función de módulo
  `payloadOf(data: string, send: AsyncClientSend): unknown`. Con `send.json === true` intenta
  `JSON.parse(data)` y, si lanza, devuelve `data`. Las dos llamadas a `emit` (91 y 98) envían
  `payloadOf(data, send)`. El cliente WebSocket ignora el campo.
- Tests: `socketio-client-payload.test.ts` gana `a json payload leaves as the value it means`
  (objeto, lista, número, `null`), JSON roto sale como texto, y tipo texto con contenido JSON
  sale como texto. `resolve-ws-send.test.ts`: la marca cruza, y se interpreta lo ya resuelto
  (una variable dentro del JSON). Un caso en `apps/async/tests/e2e/socketio-path.spec.ts`: el
  servidor contesta `typeof payload` y la actividad muestra `object`.
- `docs/specs/mandor.md`, sección de Socket.IO: una frase con la regla.

**No hacer.** No cambiar lo que guarda la actividad de salida: sigue siendo el texto escrito. No
tocar WebSocket ni GraphQL.

**Cierre.** `npm run ci:test -- packages/transport-async/tests/client apps/async/tests/unit-node/main/ws`
y `npm run ci:e2e -- socketio-path.spec.ts`.

### [x] Fase 2: Un evento llega entero, con ninguno o con varios argumentos

**Objetivo.** `emit('tick')` y `emit('moved', 1, { x: 2 })` aparecen en la actividad como lo que
son.

```check
contains packages/transport-async/src/activity/activity-record.ts "args?: number"
contains packages/transport-async/src/client/socketio-client.ts "function argumentsOf("
contains packages/i18n/src/lang/es/connections.json "eventNoArguments"
contains packages/i18n/src/lang/es/connections.json "eventArgumentCount"
```

**Cambios.**

- `packages/transport-async/src/client/socketio-client.ts`:
    - `function argumentsOf(raw: unknown[]): unknown[]`: la lista sin el callback final, si lo
      trae.
    - `messageOf` deja de devolver `undefined`. Con cero argumentos:
      `{ kind: 'text', data: '', args: 0 }`. Con uno: lo de hoy, sin `args`. Con varios:
      `{ kind: 'text', data: JSON.stringify(lista), args: n }`, donde cada `Uint8Array` de la
      lista se sustituye por `"[binary · N bytes]"`.
    - `onAny` (68–74) y el callback de ACK (98–104) informan siempre: se van los dos
      `if (message !== undefined)`.
- `WsMessage` (donde se declare en `packages/transport-async/src/client/`) y `ActivityRecord`
  (`activity/activity-record.ts`) ganan `args?: number | undefined`. Quien arma el registro
  (`recordOf` y `recordReply`) lo copia. `activity-record.ts` va entre marcas `jscpd:ignore`:
  el espejo de `packages/ipc/src/ws/ws-activity.ts` gana el mismo campo opcional en su esquema.
- Ventana, `apps/async/src/renderer/activity/components/row/ConnectionMessageRow.tsx`: junto al
  nombre del evento, una marca de texto secundario cuando `args` está: `eventNoArguments` para 0
  y `eventArgumentCount` con la cuenta para más de uno. Componente satélite en el mismo archivo.
- `packages/i18n/src/lang/{en,es}/connections.json` y `npm run i18n`: `eventNoArguments`
  («no data» / «sin datos») y `eventArgumentCount` («{{count}} arguments» / «{{count}} argumentos»).
- Tests: `socketio-client.test.ts` (cero, uno, varios, callback final descartado, binario dentro
  de una lista, y lo mismo con el adaptador v2), un test de jsdom de la fila, y la lectura de una
  grabación antigua sin `args` en el test de `ws-activity`.

**No hacer.** No cambiar el evento de un solo argumento: es el caso de todos los días y sus
grabaciones ya existen. No añadir editor de argumentos.

**Cierre.** `npm run ci:test -- packages/transport-async/tests packages/ipc/tests apps/async/tests/unit-dom/activity`.

### [x] Fase 3: Un ACK vacío confirma, y uno tardío se enlaza con su envío

**Objetivo.** La actividad dice «agotado» solo cuando el servidor no llamó al callback a tiempo,
y si lo llama después lo enlaza y lo marca.

```check
contains packages/transport-async/src/manager/ack-waiting.ts "expiredAcks"
contains packages/transport-async/src/activity/activity-record.ts "lateReply?: boolean"
contains packages/i18n/src/lang/es/connections.json "ackLate"
contains packages/transport-async/tests/manager/connection-manager-acks.test.ts "an empty answer settles the wait"
```

**Cambios.**

- El ACK vacío queda resuelto por la fase 2 (el callback informa siempre). Esta fase lo fija con
  su test: `an empty answer settles the wait` en `connection-manager-acks.test.ts` y en
  `socketio-client-ack.test.ts`.
- `packages/transport-async/src/manager/ack-waiting.ts`:
    - `AckBook` gana `expiredAcks: Map<string, number>` (id → cuándo salió). Al vencer, `armAck`
      guarda ahí la espera antes de borrarla; si el mapa pasa de 64 entradas, se va la más
      antigua (`EXPIRED_ACKS_KEPT = 64`).
    - `recordReply`: si `settleAck` no encontró espera y el id está en `expiredAcks`, el registro
      lleva `late: true` y `elapsedMs` desde el envío, y la entrada sale del mapa.
    - `cancelAcks` vacía también `expiredAcks`.
- `ActivityRecord` y su espejo en `packages/ipc/src/ws/ws-activity.ts` ganan
  `late?: boolean | undefined`.
- Ventana, `ConnectionMessageRow.tsx`: la respuesta con `late` lleva la marca `ackLate`
  («late» / «tardía») junto a su tiempo. La fila de agotado no cambia: fue verdad cuando se
  escribió.
- `packages/i18n/src/lang/{en,es}/connections.json` y `npm run i18n`.
- Tests: `connection-manager-acks.test.ts` con temporizadores falsos (respuesta tras el plazo →
  `late` y tiempo real; respuesta a un id desconocido → sin marca; la entrada 65 expulsa la
  primera; cerrar la conexión vacía el mapa) y la fila en jsdom.

**No hacer.** No reescribir ni borrar la fila de agotado cuando llega la tardía: la actividad es
un registro, no un estado. No cambiar el plazo por defecto.

**Cierre.** `npm run ci:test -- packages/transport-async/tests apps/async/tests/unit-dom/activity`.

### [ ] Fase 4: Los ajustes de Socket.IO solo ofrecen lo que aplica

**Objetivo.** El diálogo de una conexión Socket.IO no muestra el latido, y el límite de tamaño
corta también por `polling`.

```check
contains apps/async/src/renderer/features/connections/components/dialog/ConnectionSettingsDialog.tsx "SOCKETIO_SECTIONS"
contains packages/transport-async/src/client/socketio-client.ts "maximumPayloadBytes"
contains packages/transport-async/tests/client/socketio-client-payload.test.ts "ends the connection over polling too"
```

**Cambios.**

- `ConnectionSettingsDialog.tsx`: constante `SOCKETIO_SECTIONS` con las secciones de hoy menos
  `keepalive` (las `SHARED_SECTIONS` filtradas por id), usada en `SECTIONS.socketio`. Nada borra
  el `keepalive` guardado en la conexión.
- `packages/transport-async/src/client/socketio-client.ts`: el cliente recibe el mismo
  `maximumPayloadBytes` que `socketio-dial.ts:141–165` lee de las opciones. En `onAny` y en el
  callback de ACK, si hay límite y el evento lo pasa (`Buffer.byteLength` del texto, o
  `byteLength` de los bytes), no informa del evento: pasa por `handleError` un error con
  `code: 'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH'` (la causa `too-large` del plan 04) y desconecta.
- Tests: `socketio-client-payload.test.ts` gana `ends the connection over polling too` (límite
  1 KiB, evento de 4 KiB, transportes `polling` y `websocket`: los dos terminan con la causa) y
  un evento en el límite exacto pasa. Test de jsdom del diálogo: Socket.IO no lista el latido,
  WebSocket y GraphQL sí, y cambiar el tipo de Socket.IO a WebSocket conserva el valor guardado.
  Un caso en `apps/async/tests/e2e/connection-settings.spec.ts` para lo primero.
- `docs/specs/mandor.md`, ajustes por conexión: Socket.IO sin latido propio; el límite es por
  evento.

**No hacer.** No tocar el tope de 16 MiB de `polling-agent-of.ts`: protege la respuesta entera
del poll y es otra unidad. No añadir un panel con el latido negociado.

**Cierre.** `npm run ci:verify` y `npm run ci:e2e -- connection-settings.spec.ts socketio-path.spec.ts`.

## Deudas

Ninguna todavía.
