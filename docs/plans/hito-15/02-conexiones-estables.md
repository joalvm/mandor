# Plan 02 — Una conexión de Realtime se cancela, se recupera sola y aguanta cortes

## Contexto

Cuatro huecos, medidos en el código:

- **No se puede cancelar mientras conecta.** `ConnectionPanel.tsx`
  (`apps/async/src/renderer/features/connections/components/panel/`) pasa
  `pending={wsState === 'connecting' || wsState === 'closing'}` y `ConnectionToolbar.tsx` pinta
  el botón con `loading={pending}`: mientras conecta no se puede pulsar. El transporte sí sabe
  abortar (`ws-client.ts`, `close()` hace `terminate()` con el intento en vuelo). La spec
  (`docs/specs/pendiente.md` §3) dice además que «el socket a medio abrir vive hasta su reloj
  (≤ 10 s)»: nadie lo midió con un test.
- **Agotar los intentos es definitivo.** La política es 5 intentos entre 500 ms y 8 s (unos
  15 s en total). `handleClosed` de `packages/transport-async/src/manager/connection-manager.ts`
  suelta la conexión (`release`) cuando `scheduleRetry` contesta `exhausted`. Una red que tarda
  20 s en volver, o un portátil que despierta, deja la conexión en error hasta que alguien pulsa
  «Conectar». El push de estado (`packages/ipc/src/ws/ws-state.ts`) no distingue «se agotaron
  los intentos» de un cierre fatal (credenciales rechazadas).
- **No hay prueba de cortes repetidos.** Los tests de reconexión cubren un corte. Nada prueba
  cincuenta cortes seguidos con envíos en medio: sockets duplicados, relojes vivos tras cerrar.
- **`apps/async/tests/e2e/reconnect-path.spec.ts` falla a veces en Windows.** Tras matar el
  servidor queda «Disconnected» y nunca «Connecting» (`docs/specs/pendiente.md` §2). Sin causa
  conocida; no hay forma de repetirlo a pedido.

## Decisiones base

- **El botón nunca queda sin poder pulsarse.** Mientras conecta o reintenta dice «Cancelar» y
  cierra. Un botón girando que no responde es un bloqueo.
- **Los límites de reconexión no cambian.** 5 intentos, 500 ms–8 s: están en «Límites vigentes»
  de `docs/specs/mandor.md`.
- **La recuperación la dispara la ventana, con el evento `online`.** Al agotar los intentos el
  main suelta cabeceras y claves a propósito (`release`): solo la ventana puede abrir otra vez,
  por el mismo camino que «Conectar». `online` es del runtime, sin IPC nuevo. Cubre la red que
  vuelve y el portátil que despierta sin red.
- **Solo revive lo que se cayó solo.** Un cierre del usuario o un cierre fatal no se reabre. Un
  intento de revivir por cada vuelta de red: si falla, corre la política normal y espera a la
  siguiente vuelta. Sin bucles.
- **El caos se prueba con semilla fija.** Un test que falla una de cada cien veces no prueba
  nada: la secuencia de cortes sale de un generador con semilla.
- **Un flake se arregla por su causa.** Nunca subir reintentos ni tiempos de espera.

## No entra aquí

- Qué pasa con las operaciones GraphQL en curso al caer: plan 01.
- Los otros tres tests inestables de `docs/specs/pendiente.md` §2 (`commit-scheduler`,
  `merge-divergence`, `clone-origin.handlers`): el workflow de la fase 5 sirve para perseguirlos;
  siguen en `pendiente.md`.
- Pausar los intentos mientras no hay red: la recuperación al volver ya lo cubre.
- Request: cada envío HTTP abre su propio agente (`dispatcherOf`,
  `packages/transport-sync/src/proxy/dispatcher-of.ts`); no hay socket reutilizado que se quede
  viejo.

## Librerías antes que código

| Pieza                   | Candidata                                 | Decisión                                                                  |
| ----------------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| Saber que volvió la red | evento `online` del runtime (Chromium)    | Se usa. `powerMonitor` de Electron pediría un canal IPC nuevo             |
| Azar con semilla        | `fast-check`, `seedrandom`                | No. Un generador congruencial de cinco líneas en `tests/support/` alcanza |
| Repetir un e2e en CI    | `--repeat-each` de Playwright (instalado) | Se usa                                                                    |

El plan no añade dependencias.

## Las dos apps

| Pieza                          | Dónde vive                                               | Quién la usa                                               |
| ------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------- |
| Cancelar, revivir, `exhausted` | `apps/async`, `packages/transport-async`, `packages/ipc` | Solo Realtime: fila «Reintento» de la tabla de diferencias |
| `flakes.yml`                   | `.github/workflows/`                                     | Las dos apps: repite cualquier test a pedido               |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: Conectar se puede cancelar, y cancelar suelta el socket al momento

**Objetivo.** Mientras conecta o reintenta, el botón dice «Cancelar» y al pulsarlo la conexión
queda cerrada y el socket a medio abrir destruido, sin esperar su reloj.

```check
absent apps/async/src/renderer/features/connections/components/panel/ConnectionPanel.tsx "wsState === 'connecting' || wsState === 'closing'"
contains packages/i18n/src/lang/en/connections.json "cancelConnect"
contains packages/i18n/src/lang/es/connections.json "cancelConnect"
file packages/transport-async/tests/manager/connection-manager-cancel-dial.test.ts
no-match docs/specs/pendiente.md /Cancelar antes de conectar/
```

**Cambios.**

- `packages/transport-async/tests/manager/connection-manager-cancel-dial.test.ts` (nuevo),
  primero y en rojo si el residual es cierto: un servidor TCP que acepta y nunca contesta el
  handshake; se abre, se cierra a los 50 ms; el servidor ve el socket cerrado antes de 1 s
  (esperando por condición), el estado final es `closed` y no queda reloj vivo. Tres
  transportes: `websocket`, `graphql`, `socketio` (este con un servidor HTTP que no contesta el
  sondeo).
- Si algún transporte falla el test: arreglar su `close()` (`ws-client.ts`, `socketio-client.ts`,
  `graphql-client.ts`) para destruir el socket en vuelo. Si los tres pasan, el residual de la
  spec era falso: se borra igual.
- `ConnectionPanel.tsx` y `ConnectionToolbar.tsx`: `pending` solo vale para `closing`. En
  `connecting` y `reconnecting` el botón es secundario, dice `cancelConnect` y llama al mismo
  cierre que «Desconectar».
- `packages/i18n/src/lang/{en,es}/connections.json`: `cancelConnect` («Cancel» / «Cancelar»).
  `npm run i18n`.
- `docs/specs/pendiente.md` §3: borrar la fila «Cancelar antes de conectar».
- Tests de ventana en `apps/async/tests/unit-dom/features/connections/`: en `connecting` y en
  `reconnecting` el botón se llama «Cancel», está habilitado y cierra.

**No hacer.** Cambiar la píldora de estado ni los textos de la consola.

**Cierre.** `npm run ci:test -- packages/transport-async/tests/manager apps/async/tests/unit-dom/features/connections`
y `npm run ci:check -- packages/transport-async apps/async/src/renderer/features/connections packages/i18n`.
Con `npm run dev:async`: conectar a `ws://10.255.255.1` (no contesta) y pulsar «Cancelar»: vuelve
a «Conectar» al instante.

### [x] Fase 2: El push de estado dice cuándo se agotaron los intentos

**Objetivo.** La ventana distingue una conexión que se rindió tras reintentar de una que el
servidor cerró para siempre.

```check
contains packages/ipc/src/ws/ws-state.ts "exhausted"
contains packages/transport-async/src/manager/connection-manager.ts "exhausted:"
matches packages/transport-async/tests/manager/connection-manager-reconnect.test.ts /exhausted: true/
```

**Cambios.**

- `packages/transport-async/src/manager/connection-manager.ts`, `handleClosed`: el push lleva
  `exhausted: true` solo si `outcome === 'exhausted'` y el cierre no fue fatal. El tipo del
  evento de estado (`connection-manager-events.ts`) gana el campo opcional.
- `packages/ipc/src/ws/ws-state.ts`: `wsStatePushSchema` gana `exhausted: z.boolean().optional()`
  y su tipo, con comentario: «lo lee la ventana para revivir al volver la red».
- `apps/async/src/main/ws/`: el reenvío del push a la ventana conserva el campo.
- Tests: `connection-manager-reconnect.test.ts` (cinco caídas → push con `exhausted: true`;
  cierre fatal → sin el campo; cierre del usuario → sin push de error) y el test del esquema en
  `packages/ipc/tests/ws/`.

**No hacer.** Guardar la conexión en el main después de agotar: `release` se queda.

**Cierre.** `npm run ci:test -- packages/transport-async/tests/manager packages/ipc/tests/ws apps/async/tests/unit-node/main/ws`
y `npm run ci:check -- packages/transport-async packages/ipc apps/async/src/main/ws`.

### [x] Fase 3: Al volver la red, lo que se rindió se abre solo

**Objetivo.** Una conexión que agotó sus intentos se vuelve a abrir cuando la red vuelve, sin
que nadie pulse nada; una cerrada por el usuario o rechazada por el servidor no.

```check
file apps/async/src/renderer/features/connections/lib/revivable-connections.ts
tested apps/async/src/renderer/features/connections/lib/revivable-connections.ts
file apps/async/src/renderer/features/connections/hooks/useReviveOnReturn.ts
tested apps/async/src/renderer/features/connections/hooks/useReviveOnReturn.ts
contains docs/specs/mandor.md "al volver la red"
```

**Cambios.**

- Store de conexiones de la ventana: al recibir un push con `exhausted: true`, la conexión queda
  marcada `revivable`. La marca se borra con cualquier acción del usuario sobre ella (conectar,
  desconectar, editar, borrar) y al abrir.
- `apps/async/src/renderer/features/connections/lib/revivable-connections.ts` (nuevo, puro):
  dado el estado del store, los ids marcados cuya conexión sigue existiendo y tiene la
  reconexión encendida.
- `apps/async/src/renderer/features/connections/hooks/useReviveOnReturn.ts` (nuevo): escucha
  `online` en `window`; por cada id revivible llama la misma acción que «Conectar» y borra la
  marca antes de llamar. Limpia el listener al desmontar. Las promesas van con
  `fireAndForget`.
- El hook se monta una vez, donde la app de Realtime monta la restauración de conexiones al
  arrancar.
- `docs/specs/mandor.md`, «Límites vigentes», fila de reconexión: añadir «Agotados los
  intentos, la conexión se abre otra vez al volver la red».
- Tests en `apps/async/tests/unit-dom/features/connections/`: revive tras `online`; no revive
  la cerrada por el usuario; no revive la de cierre fatal; no revive con la reconexión apagada;
  un `online` → un solo intento por conexión; dos `online` seguidos sin nueva caída → un
  intento; desmontar quita el listener.

**No hacer.** Canal IPC nuevo. Sondeo por reloj. Aviso al usuario: la línea de estado de la
consola ya cuenta la apertura.

**Cierre.** `npm run ci:test -- apps/async/tests/unit-dom/features/connections` y
`npm run ci:check -- apps/async/src/renderer/features/connections docs/specs`. Con
`npm run dev:async`: conectar a un servidor local, apagar la red del sistema 30 s (queda en
error), encenderla: conecta sola.

### [x] Fase 4: Cincuenta cortes seguidos no dejan nada roto

**Objetivo.** Un test con semilla fija corta el socket cincuenta veces, con envíos en medio, y
comprueba las invariantes de la conexión.

```check
file packages/transport-async/tests/manager/connection-manager-chaos.test.ts
file packages/transport-async/tests/support/seeded-random.ts
```

**Cambios.**

- `packages/transport-async/tests/support/seeded-random.ts` (nuevo): generador congruencial con
  semilla; devuelve `() => number` en [0, 1).
- `packages/transport-async/tests/manager/connection-manager-chaos.test.ts` (nuevo), con
  servidor real y una política de reintento corta inyectada (`baseMs: 1`, `ceilingMs: 5`,
  `maxAttempts: 100`). En cada vuelta el generador elige: cortar desde el servidor, enviar un
  mensaje, o las dos. Por transporte (`websocket`, `socketio`, `graphql` con una suscripción
  reanudable). Al final afirma:
    - el servidor nunca tuvo dos sockets vivos de la misma conexión a la vez;
    - cada mensaje que el cliente dio por enviado llegó una vez, nunca dos;
    - el estado final es `open` y la cuenta de intentos volvió a cero;
    - tras `close()` no queda reloj vivo ni socket abierto en el servidor;
    - la suscripción se reanudó tras cada corte con su mismo id.
- Lo que el test saque a la luz se arregla en esta fase, con un caso mínimo aparte que lo
  reproduzca sin azar.

**No hacer.** Reducir las vueltas para ganar segundos. `it.retry` o `maxRetries`.

**Cierre.** `npm run ci:test -- packages/transport-async/tests/manager/connection-manager-chaos.test.ts`
tres veces seguidas en verde, y `npm run ci:check -- packages/transport-async`.

### [x] Fase 5: Un workflow repite un test en Windows hasta verlo fallar

**Objetivo.** Se puede lanzar a mano la repetición de un e2e o de un test de vitest en
`windows-latest` y bajar la traza del fallo.

```check
file .github/workflows/flakes.yml
contains docs/ci-local.md "flakes.yml"
```

**Cambios.**

- `.github/workflows/flakes.yml` (nuevo). Dos disparadores:
    - `workflow_dispatch` con entradas `spec` (ruta) y `repeat` (número, 30 por defecto): sirve
      cuando el archivo ya está en `main`;
    - `push` a ramas `flakes/**`: sirve antes de fusionar, porque GitHub solo deja lanzar a
      mano un workflow que ya está en la rama predeterminada. La ruta y las repeticiones salen
      del mensaje del último commit, con la forma exacta `flakes: <ruta> x<n>`.
- Un paso inicial resuelve `spec` y `repeat` de una fuente o de la otra. El mensaje del commit
  y las entradas llegan al script por `env`, nunca interpolados en `run`, y se validan contra
  `^[A-Za-z0-9_./-]+$` y `^[0-9]{1,3}$`: lo que no casa termina el job con error.
- Un job en `windows-latest` con `timeout-minutes`. Instala como el job de Windows de `ci.yml`
  (mismas actions, mismas versiones fijadas). Si la ruta es un e2e, corre Playwright con
  `--repeat-each=<repeat> --trace=retain-on-failure` y sube `test-results/` como artefacto al
  fallar; si no, corre vitest sobre esa ruta en bucle. Sin secretos, permisos de solo lectura.
- `docs/ci-local.md`: qué es y las dos formas de lanzarlo:
  `gh workflow run flakes -f spec=<ruta> -f repeat=<n>`, o una rama `flakes/<nombre>` salida de
  la rama de trabajo con un commit vacío `flakes: <ruta> x<n>`, que se borra al terminar.

**No hacer.** Dispararlo en PR ni por horario. Dejar viva una rama `flakes/*`.

**Cierre.** `npm run ci:check -- .github docs/ci-local.md`. Prueba de que corre: rama
`flakes/reconnect` desde la rama del plan, commit vacío
`flakes: apps/async/tests/e2e/reconnect-path.spec.ts x50`, `git push`; el run aparece en
`gh run list --workflow flakes`. Su traza es la entrada de la fase 6.

### [x] Fase 6: `reconnect-path` deja de fallar en Windows por su causa

**Objetivo.** El run de 50 repeticiones pasa entero, con un test de regresión que falla sin el
arreglo.

```check
no-match docs/specs/pendiente.md /reconnect-path\.spec/
```

**Cambios.**

- Con la traza del run rojo, seguir la skill de diagnóstico de bugs: reproducir, aislar,
  arreglar. Las dos hipótesis de `pendiente.md` §2 se comprueban primero: (a) el main no
  reintenta porque `scheduleRetry` da `skipped` (`userClosed` puesto por un cierre que se cruzó,
  u `openedOnce` falso porque el servidor murió antes del primer `open`); (b) la ventana pierde
  el estado por un `connectionsStore.reset()` que llega tarde.
- El test de regresión va en el nivel más barato que reproduce la causa: unit-node en
  `packages/transport-async/tests/manager/` si es del gestor, unit-dom en
  `apps/async/tests/unit-dom/features/connections/` si es del store. Falla sin el arreglo.
- `docs/specs/pendiente.md` §2: borrar la fila de `reconnect-path.spec.ts`. Las otras tres se
  quedan.
- Lanzar `flakes` con 50 repeticiones sobre el spec, por la rama `flakes/reconnect` puesta al
  día con el arreglo: verde entero. Después se borra esa rama, local y en el servidor.

**No hacer.** Subir `timeout`, `expect.poll` o reintentos del spec. Cambiar el spec para que
espere menos cosas.

**Resultado.** No hubo rojo que seguir. En `windows-latest`, sin reintento, el spec pasó 50, 300
y 80 veces seguidas (la última con `--fully-parallel --workers=4`), y otras 80 con el código de
antes de este plan: 510 de 510. Desde que el repo es público, ninguno de los 46 runs de `ci` que lo
corrieron en Windows lo reintentó. Sin fallo no hay causa ni test de regresión que la sostenga: por
decisión del dueño la fila sale de `pendiente.md` y, si vuelve, `flakes` está para cazarla. Runs:
49363528420, 49365020313, 49373727363, 49376074060.

**Cierre.** `npm run ci:test -- <ruta del test de regresión>`,
`npm run ci:e2e -- async/tests/e2e/reconnect-path` y `npm run ci:verify`. El run de `flakes` en
verde, enlazado en el cuerpo del commit.

## Deudas

Ninguna.
