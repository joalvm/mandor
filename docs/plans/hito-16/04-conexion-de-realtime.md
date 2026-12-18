# Plan 04 — La conexión de Realtime dice la verdad: cerrar gana, nada revive solo y la barra nombra el destino real

## Contexto

Seis fallos de una misma pieza, la vida de un socket en Mandor Realtime. Todos reproducidos en la auditoría del producto (A1, A2, A3, C1, C5 y el tercer punto de C6; la
tabla de hallazgos está en el [README](README.md) del hito) y comprobados contra el árbol actual.

- **Una apertura vieja le gana a Cerrar.** `apps/async/src/main/ws/open-socket.ts:122` crea el
  `AbortController` dentro de `runBeforeConnect` y lo suelta en su `finally` (líneas 140–144), al
  acabar el script. Quedan dos esperas sin nadie que las pueda cancelar: `resolveWsOpen` (230) y
  `deps.networkFor` (231). Un Cerrar, u otra apertura de la misma conexión, que llega en ese hueco
  no encuentra nada que abortar, y la apertura vieja termina en `deps.opened.set` (245) y
  `deps.manager.open` (249). Cuando la conexión no tiene scripts ni se registra el controlador: la
  línea 167 pasa `new AbortController().signal`, una señal que nadie puede abortar.
- **Una conexión sin reintentos se reabre sola.** `open-socket.ts:251` abre con `NO_RECONNECT`
  (`maxAttempts: 0`) cuando corrió un script previo. Al caer,
  `packages/transport-async/src/manager/reconnect-policy.ts:64` contesta `exhausted` porque
  `0 >= 0`, y `connection-manager.ts:242` publica `exhausted: true`. La ventana lo lee como «se
  quedó sin intentos» (`useConnectionPushes.ts:76`, `setRevivable`) y la reabre cuando vuelve la
  red (`useReviveOnReturn.ts`). El texto de `packages/i18n/src/lang/en/scripts.json:33` promete lo
  contrario: «it does not reconnect on its own».
- **Una caída no dice por qué.** `connection-manager.ts:246` omite `reason` siempre que cae un
  socket que estaba abierto (`dropped`). Dos causas las conoce Mandor porque las produce él: el
  pong que no llegó (`packages/transport-async/src/client/keepalive-watchdog.ts`, que llama
  `stop(); onDropped();` sin dejar causa) y el mensaje que pasa del límite (`maxPayload` en
  `dial-options-of.ts:43`). Las dos se ven como una pérdida cualquiera.
- **Una operación GraphQL contestada se queda en el libro.**
  `packages/transport-async/src/manager/operations.ts`: una operación silenciosa (la
  introspección) cancela su temporizador al recibir el primer `next`, y solo sale del libro con
  `complete` o `error`. Un servidor que contesta y no cierra la deja ahí hasta que cae el socket.
- **«Resultado desconocido» después de recibir el resultado.** `operations.ts:186` registra
  `kind: 'lost'` para toda operación viva al caer el socket, también la que ya recibió su `next`.
  El texto (`packages/i18n/src/lang/en/connections.json:112`, `operationLost`) dice que el
  servidor no contestó. Contestó.
- **La barra muestra una dirección y el socket habla con otra.** `ConnectionPanel.tsx:105–119`
  pasa a `ConnectionToolbar` la URL del documento, que se edita con el socket abierto, junto al
  estado del socket. Con «Conectado» a la vista, el envío sale al destino con que se marcó.

## Decisiones base

- **Un `AbortController` por apertura, vivo hasta entregar el socket al gestor.** Es lo mínimo que
  cierra las dos carreras, y `deps.opening` ya existe para guardarlo. No hay contador de
  generaciones aparte: el controlador es la identidad de la apertura.
- **`exhausted` significa «tenía reintentos y se le acabaron».** Con `maxAttempts` 0 no había
  ninguno: no se publica. El gestor decide una vez; la ventana no cambia.
- **La causa de una caída se dice solo si Mandor la conoce.** Dos causas locales nuevas,
  `keepalive` y `too-large`. Una caída sin evidencia sigue sin motivo: no se inventa.
- **La operación silenciosa conserva su plazo de 30 s como plazo final.** Contestada o no, a los
  30 s sale del libro y se le dice `stop` al servidor. Mientras está en el libro, sus tramas tardías
  siguen fuera de la actividad, como hoy. No hay lista de operaciones retiradas.
- **Tres finales de operación, no dos:** terminó (`complete`/`error`), se perdió sin respuesta
  (`lost`, como hoy) y se cortó después de responder (`interrupted`, nuevo). Ninguno reenvía.
- **El destino marcado lo recuerda la ventana, no main.** Lo que hace falta es comparar la
  plantilla con que se marcó contra la del documento, y las dos están en la ventana. Sin campo
  nuevo en el IPC ni en main. La barra enseña la plantilla (`{{host}}/ws`), nunca el valor
  resuelto: un secreto expandido no se pinta.
- **Nada se bloquea.** Con la dirección cambiada el envío sigue saliendo por el socket abierto; la
  barra lo dice y ofrece reconectar. No se reconecta sola al escribir.

## No entra aquí

- Detectar que cambió el **valor** de una variable del entorno con la plantilla igual. La barra
  compara plantillas; resolver en la ventana pide el entorno entero con sus secretos. Se anota en
  [`pendiente.md`](../../specs/pendiente.md) §3 al cerrar la fase 6.
- Un plazo propio para el primer resultado de una suscripción: cortaría suscripciones sanas que
  tardan en emitir.
- El latido negociado de Engine.IO y los ajustes de Socket.IO: [plan 05](05-socketio-fiel.md).
- Un panel de diagnóstico de red (proxy, DNS, certificados efectivos): sin demanda medida.

## Librerías antes que código

| Pieza                       | Candidata                     | Decisión                                                  |
| --------------------------- | ----------------------------- | --------------------------------------------------------- |
| Cancelar una apertura       | `AbortController` del runtime | Ya se usa. Se alarga su vida, no se añade nada            |
| Causa del mensaje grande    | `ws` (ya instalada)           | Su error trae `code: 'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH'` |
| Comparar el destino marcado | ninguna                       | Igualdad de seis campos de texto                          |

El plan no añade dependencias.

## Las dos apps

| Pieza                           | Dónde vive                                      | Quién la usa |
| ------------------------------- | ----------------------------------------------- | ------------ |
| Apertura cancelable             | `apps/async/src/main/ws/`                       | Realtime     |
| Reintentos, causas, operaciones | `packages/transport-async/src/manager/`         | Realtime     |
| Destino marcado y Reconectar    | `apps/async/src/renderer/features/connections/` | Realtime     |

Solo Realtime. Request no tiene conexión persistida: fila «Pestaña» de la tabla de diferencias de
[`mandor.md`](../../specs/mandor.md).

## Criterios de entrada

Ningún paquete, capa ni dependencia nueva. Los dos archivos que nacen (`dialed-target.ts`,
`reconnect-connection.ts`) viven en la feature de conexiones de Realtime, su único consumidor.

### [x] Fase 1: Cerrar y la última apertura siempre ganan

**Objetivo.** Un Cerrar o una apertura nueva cancelan la apertura en curso en cualquier punto, no
solo mientras corre su script.

```check
file apps/async/tests/unit-node/main/ws/open-socket-race.test.ts
absent apps/async/src/main/ws/open-socket.ts "new AbortController().signal"
contains apps/async/src/main/ws/open-socket.ts "function isCancelled("
```

**Cambios.**

- `apps/async/src/main/ws/open-socket.ts`:
    - `OpenRun` gana `controller: AbortController`. `openSocket` lo crea justo después de validar
      la petición (tras la línea 187): aborta el anterior con
      `deps.opening.get(id)?.abort('replaced' satisfies OpeningEnd)`, crea el suyo y hace
      `deps.opening.set(id, controller)`. La línea 158 de `guardOf`, que hoy aborta el anterior,
      se borra: ya ocurrió.
    - `runBeforeConnect` deja de crear y de soltar controlador (se van las líneas 122, 124 y el
      `finally` de 140–144) y usa `run.controller`. La rama sin scripts de `guardOf` (línea 167)
      pasa `run.controller.signal`.
    - Nace `function isCancelled(run: OpenRun): boolean`: lee `run.controller.signal.aborted` y,
      si lo está, deja `run.replaced = signal.reason === 'replaced'`.
    - `dial` comprueba `isCancelled(run)` después de `await resolveWsOpen(...)` y después de
      `await deps.networkFor(...)`. Si está cancelada: `run.refusal = failure('ws-open-cancelled',
'The open was cancelled.')` y vuelve sin tocar `deps.opened` ni el gestor.
    - Tras la segunda comprobación, y antes de `deps.opened.set`, la apertura suelta su entrada:
      `if (deps.opening.get(id) === run.controller) deps.opening.delete(id)`. Desde ahí el socket
      es del gestor y Cerrar va por `manager.close`, como hoy.
    - `openSocket` envuelve el intento en `try/finally` que repite ese borrado condicionado, para
      el camino que falla antes de llegar a `dial`.
- `apps/async/src/main/ws/ws.handlers.ts` no cambia: su cierre (234–255) ya aborta
  `deps.opening`. Lo que cambia es que ahora la entrada existe durante toda la apertura.
- `apps/async/tests/unit-node/main/ws/open-socket-race.test.ts`, con una barrera en `networkFor`
  (una promesa que el test resuelve a mano; sin esperas por reloj), cuatro casos:
    1. Pausar A en `networkFor`, cerrar, soltar A: el gestor no recibe ningún `open` y A contesta
       `ws-open-cancelled`.
    2. Pausar A, abrir B hasta el final, soltar A: el gestor recibió un solo `open`, el de B, y
       `deps.opened` guarda la entrada de B.
    3. Igual que 2 pero soltando A antes de que B termine: mismo resultado.
    4. Sin scripts: pausar en `resolveWsOpen` (doble de `assertUrl` con barrera), cerrar, soltar:
       ningún `open`.

**No hacer.** No tocar `ConnectionManager`. No añadir estados a `WsState`. No cambiar el texto ni
el código de `ws-open-cancelled`: la ventana ya lo trata como decisión de la persona
(`lib/open-socket.ts:70`).

**Cierre.** `npm run ci:test -- apps/async/tests/unit-node/main/ws` y
`npm run ci:check -- apps/async/src/main/ws apps/async/tests/unit-node/main/ws`.

### [x] Fase 2: Una conexión sin reintentos no se reabre sola

**Objetivo.** Tras un script previo, o con los reintentos apagados, una caída deja la conexión
cerrada aunque vuelva la red.

```check
contains packages/transport-async/src/manager/connection-manager.ts "maxAttempts > 0"
contains packages/transport-async/tests/manager/connection-manager-reconnect.test.ts "is not left for the window to revive"
```

**Cambios.**

- `packages/transport-async/src/manager/connection-manager.ts:242`: la condición de `gaveUp` pasa
  a `outcome === 'exhausted' && !fatal && connection.policy.maxAttempts > 0`. El comentario de
  encima gana una frase: sin intentos propios no hay nada agotado.
- `packages/transport-async/tests/manager/connection-manager-reconnect.test.ts`: caso
  `a connection with no retries is not left for the window to revive`. Abre con
  `reconnect: { baseMs: 0, ceilingMs: 0, maxAttempts: 0 }`, cierra el servidor y afirma que el
  push de estado final no lleva `exhausted`. Junto a él, el caso que ya existe con reintentos
  sigue afirmando `exhausted: true`.

**No hacer.** No tocar `useReviveOnReturn.ts` ni `revivable-connections.ts`: sin la marca no hay
nada que revivir. No cambiar `reconnect-policy.ts`: `exhausted` sigue siendo su respuesta, y quien
la publica decide.

**Cierre.** `npm run ci:test -- packages/transport-async/tests/manager`.

### [x] Fase 3: Una caída por latido o por tamaño dice su causa

**Objetivo.** Cuando Mandor corta un socket abierto porque no llegó el pong o porque llegó un
mensaje mayor que el límite, la actividad lo dice.

```check
contains packages/transport-async/src/client/socket-failure-reason.ts "'too-large'"
contains packages/ipc/src/ws/ws-failure-reason.ts "'keepalive'"
contains packages/transport-async/src/manager/connection-manager.ts "LOCAL_CAUSES"
matches packages/i18n/src/lang/es /ws-message-too-large/
```

**Cambios.**

- `packages/transport-async/src/client/socket-failure-reason.ts`: `SocketFailureReason` gana
  `'keepalive'` y `'too-large'`. `socketFailureReasonOf` contesta `'too-large'` para un error con
  `code === 'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH'` y `'keepalive'` para `KeepaliveExpiredError`,
  clase nueva exportada desde este mismo archivo.
- `packages/transport-async/src/client/ws-client.ts`: donde hoy atiende el `onDropped` del
  vigilante, llama antes a `this.events.onError(new KeepaliveExpiredError())`, el mismo camino de
  la línea 255 que deja `connection.lastError`.
- `packages/transport-async/src/manager/connection-manager.ts`:
  `const LOCAL_CAUSES: ReadonlySet<SocketFailureReason> = new Set(['keepalive', 'too-large'])`
  y la línea 246 pasa a `...(dropped && !LOCAL_CAUSES.has(reason) ? {} : { reason })`.
- `packages/ipc/src/ws/ws-failure-reason.ts`: el enum gana las dos; `WS_FAILURE_CODE` las lleva a
  dos códigos nuevos, `ws-keepalive-expired` y `ws-message-too-large`, que se añaden donde vive
  `ErrorCode` (`packages/ipc/src/result/error-code.ts`).
- Textos de los dos códigos en inglés y español, en el archivo donde ya está `ws-open-tls`
  (buscar esa clave bajo `packages/i18n/src/lang/`), y `npm run i18n`. Español:
  «El servidor dejó de responder al latido» y «Llegó un mensaje mayor que el límite de la
  conexión». Inglés: «The server stopped answering the keepalive» y «A message larger than the
  limit of the connection arrived».
- Tests: `packages/transport-async/tests/client/socket-failure-reason.test.ts` (las dos causas),
  `ws-client-keepalive.test.ts` (el pong vencido deja `KeepaliveExpiredError` antes del cierre) y
  `packages/transport-async/tests/manager/connection-manager-server-close.test.ts` (una caída con
  causa local lleva `reason`; una caída sin error sigue sin él).

**No hacer.** No añadir causas que Mandor no produce (reinicio del servidor, red caída): eso es
inventar. No cambiar el código de cierre remoto, que ya viaja en `closure`.

**Cierre.** `npm run ci:test -- packages/transport-async/tests packages/ipc/tests` y, con
`npm run dev:async`, una conexión WebSocket con límite de 1 KiB contra un eco que devuelve 2 KiB:
la actividad nombra el límite.

### [x] Fase 4: Una operación GraphQL contestada termina, y un corte tras la respuesta no es «desconocido»

**Objetivo.** La introspección deja de acumular operaciones contestadas, y una mutación que
recibió su dato antes de caer el socket lo dice así.

```check
contains packages/transport-async/src/graphql/graphql-protocol.ts "'interrupted'"
contains packages/ipc/src/ws/ws-activity.ts "'interrupted'"
contains packages/i18n/src/lang/en/connections.json "operationInterrupted"
contains packages/i18n/src/lang/es/connections.json "operationInterrupted"
contains packages/transport-async/tests/manager/connection-manager-graphql-deadline.test.ts "leaves the book at its last deadline"
```

**Cambios.**

- `packages/transport-async/src/manager/operations.ts`:
    - Operación silenciosa: `answer.resolve` deja de hacer `clearTimeout(deadline.timer)`. Cuando
      el plazo (`SILENT_ANSWER_MS`) vence sobre una operación ya contestada, sale del libro y se
      envía `stop`, sin rechazar nada ni registrar trama. Sin contestar, vence como hoy
      (`timeout`). El temporizador se limpia en todo camino que saca la operación del libro:
      `complete`, `error`, `endOperation`, `rejectAnswers` y `forgetOperations`
      (`operation-book.ts`).
    - Operación ordinaria: el primer `next` deja una marca en la operación (campo `heard: true`).
      `loseOperations` registra `kind: 'interrupted'` si la tiene, y `kind: 'lost'` si no.
- `packages/transport-async/src/graphql/graphql-protocol.ts:26`: `GraphqlFrameKind` gana
  `'interrupted'`.
- `packages/ipc/src/ws/ws-activity.ts:18` (el enum espejo) y `operation-end.ts:15`
  (`interrupted` también termina la operación).
- Ventana: los tres sitios que hoy preguntan por `'lost'` tratan igual a `'interrupted'` salvo en
  el texto: `apps/async/src/renderer/activity/activity-tally.ts:23`,
  `activity/components/row/ConnectionMessageRow.tsx:66` y
  `operation-composer/track-operation-frames.ts:11`. La fila usa la clave nueva.
- `packages/i18n/src/lang/{en,es}/connections.json`, clave `operationInterrupted`, y
  `npm run i18n`. Inglés: «The connection dropped after the server answered, before it said it
  was done. It was not sent again.» Español: «La conexión cayó después de la respuesta del
  servidor y antes de que dijera que terminó. No se volvió a enviar.»
- Tests:
    - `connection-manager-graphql-deadline.test.ts`: caso `an answered silent operation leaves
the book at its last deadline` (cien operaciones silenciosas con `next` y sin `complete`;
      con temporizadores falsos, pasado el plazo el libro queda vacío y se envió un `stop` por
      cada una); una trama tardía dentro del plazo no llega a la actividad; `complete` normal
      limpia el temporizador.
    - `connection-manager-graphql-reconnect.test.ts`: caída antes del primer dato → `lost`; caída
      después → `interrupted`; ninguna de las dos reenvía; en los dos dialectos.
    - Un test de jsdom de `ConnectionMessageRow` con el texto nuevo.

**No hacer.** No tocar las suscripciones que se reanudan (`resendOperations`). No añadir un plazo
a las operaciones ordinarias.

**Cierre.** `npm run ci:test -- packages/transport-async/tests/manager apps/async/tests/unit-dom/activity`
y `npm run ci:check` sobre las rutas tocadas.

### [x] Fase 5: La ventana recuerda con qué se marcó cada conexión

**Objetivo.** Mientras un socket vive, la ventana sabe con qué plantilla se marcó, para poder
compararla con lo que hoy dice el documento.

```check
file apps/async/src/renderer/features/connections/lib/dialed-target.ts
tested apps/async/src/renderer/features/connections/lib/dialed-target.ts
contains apps/async/src/renderer/features/connections/connections.slice.ts "dialed:"
contains apps/async/src/renderer/features/connections/lib/open-socket.ts "setDialed("
```

**Cambios.**

- `lib/dialed-target.ts` (nuevo):
    - `type DialedTarget = { url: string; params: string; environmentId: string | null;
transport: ConnectionTransport; namespace: string; path: string; headers: string; auth: string;
options: string }`.
    - `dialedTargetOf(connection: Connection): DialedTarget`. `params` es
      `JSON.stringify(paramsOf(connection.params ?? []))`, con el mismo `paramsOf` que usa
      `lib/open-socket.ts` (solo las filas encendidas, en su orden). `namespace` y `path` salen de
      `connection.socketio`, cadena vacía si no hay. `headers` son las filas encendidas con
      nombre, en su orden; `auth` junta el `auth` de la conexión y el de Socket.IO; `options` lo
      que elige el protocolo o el apretón (GraphQL: protocolo, saludo y espera; Socket.IO:
      transporte del motor y versión; subprotocolos). Los tres grupos van en forma canónica, con
      las claves en orden, y siempre son plantillas.
    - `elsewhereOf(dialed, connection)`: qué grupos difieren, por campo: `address` (url, params,
      entorno, transporte, namespace y ruta), `headers`, `auth` y `options`. Nada si no hay
      diferencia.
- `connections.slice.ts`: `dialed: Record<string, DialedTarget>`, vacío al inicio, con su
  comentario: con qué se marcó cada conexión viva.
- `connections-store.ts`: acción `setDialed(connectionId, target | undefined)`.
  `setConnectionState` quita la entrada cuando el estado no es `open`, `connecting`,
  `reconnecting` ni `closing`; el borrado de una conexión (línea 92) también.
- `lib/open-socket.ts`: `setDialed(connection.id, dialedTargetOf(connection))` antes de
  `asyncBridge.ws.open` (los pushes de estado llegan durante la espera). Si la apertura falla con
  un código distinto de `ws-open-cancelled`, `setDialed(connection.id, undefined)`: una apertura
  cancelada puede haber sido sustituida por otra, que ya dejó la suya.
- Tests: `apps/async/tests/unit-dom/features/connections/dialed-target.test.ts` (igualdad y cada
  campo que la rompe; una fila de params apagada no cuenta) y un caso en el test del store: el
  destino se olvida al cerrar y sobrevive a `reconnecting`.

**No hacer.** Nada visible todavía: la fase 6 lo pinta. No persistir `dialed` en la sesión: un
socket no sobrevive a la ventana.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-dom/features/connections`.

### [x] Fase 6: La barra dice a qué dirección está conectada y ofrece reconectar

**Objetivo.** Con el socket abierto y la dirección editada, la barra lo dice y un botón reconecta
con lo que hoy dice el documento.

```check
file apps/async/src/renderer/features/connections/lib/reconnect-connection.ts
tested apps/async/src/renderer/features/connections/lib/reconnect-connection.ts
file apps/async/tests/e2e/dialed-address.spec.ts
contains apps/async/src/renderer/features/connections/components/panel/ConnectionToolbar.tsx "dialedElsewhere"
contains packages/i18n/src/lang/es/connections.json "stateConnectedElsewhere"
```

**Cambios.**

- `lib/reconnect-connection.ts` (nuevo): `reconnectConnection(connection, scope)`. Cierra con
  `asyncBridge.ws.close({ connectionId })` y, si contestó bien, abre con `openSocket(connection,
scope)`. Un fallo del cierre va a `setConnectionError`, como en `toggle-connection.ts`.
- `lib/connection-actions.ts`: devuelve también `onReconnect`.
- `hooks/useConnectionPanelState.ts`: lee `dialed` del store y devuelve `dialedElsewhere`
  (`elsewhereOf`) cuando hay entrada e `isLive(wsState)`. `ConnectionPanel.tsx` se lo pasa a la
  barra, con `onReconnect`.
- `components/panel/ConnectionToolbar.tsx`:
    - Props `dialedElsewhere?: DialedElsewhere | undefined` y `onReconnect: () => void`.
    - `ConnectionStatePill`: con `dialedElsewhere` y el socket abierto, la píldora es la de
      `components/panel/ConnectedElsewhere.tsx`, sin el tiempo transcurrido (la barra no
      envuelve), con tono `warning`, dentro de un `Tooltip` de `@mandor/ui`. Si difiere la
      dirección dice `stateConnectedElsewhere` y el tooltip `dialedAddress`; si solo difieren
      los ajustes, `stateConnectedPreviousSettings` y `dialedSettings`, que nombra los grupos
      (headers, auth, opciones), nunca sus valores.
    - `ReconnectButton`, en `ConnectedElsewhere.tsx`, con retorno temprano cuando no hay
      `dialedElsewhere`: un `IconButton` con `RefreshIcon` y nombre `reconnectToAddress` o
      `reconnectWithSettings`, dentro de `AddressEnd`, después de la píldora. Con el socket
      conectando o reconectando el botón se ofrece igual: la píldora dice el estado real del
      socket y el botón ofrece el cambio.
- `packages/i18n/src/lang/{en,es}/connections.json` y `npm run i18n`:
    - `stateConnectedElsewhere`: «Connected · previous address» / «Conectado · dirección anterior».
    - `dialedAddress`: «Connected to {{url}}. What you send goes there until you reconnect.» /
      «Conectado a {{url}}. Lo que envíes sale ahí hasta que reconectes.»
    - `reconnectToAddress`: «Reconnect to the new address» / «Reconectar a la dirección nueva».
    - `stateConnectedPreviousSettings`: «Connected · previous settings» / «Conectado ·
      configuración anterior»; `dialedSettings`, `reconnectWithSettings`, `changeHeaders`,
      `changeAuth` y `changeOptions`.
- Tests:
    - jsdom, `apps/async/tests/unit-dom/features/connections/connection-dialed-address.test.tsx`:
      editar la URL con el socket abierto cambia la píldora y dibuja el botón; devolver la URL a
      la marcada los quita; cerrado, no hay ninguno de los dos.
    - e2e, `apps/async/tests/e2e/dialed-address.spec.ts`, con dos ecos locales A y B: abrir A,
      editar a B, la píldora dice dirección anterior, un envío llega a A; pulsar Reconectar, la
      píldora dice conectado, un envío llega a B. Segundo caso con Socket.IO cambiando el
      namespace.
- `docs/specs/mandor.md`, sección de conexiones de Realtime: una frase con la regla (la barra
  compara plantillas, no valores; el envío no se bloquea). `docs/specs/pendiente.md` §3: la
  limitación del valor de variable.

**No hacer.** No reconectar al escribir. No apagar Enviar. No pintar el valor resuelto de la URL.
No mover el aviso del diálogo de ajustes (`ConnectionSettingsDialog.tsx:107–112`), que ya es
correcto.

**Cierre.** `npm run ci:verify`, `npm run ci:e2e -- dialed-address.spec.ts` y, con la app abierta,
la barra a 900 px de ancho: una sola línea, claro y oscuro, foco de teclado en el botón.

## Deudas

Ninguna.
