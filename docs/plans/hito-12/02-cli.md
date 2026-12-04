# Plan 02 — `mandor` corre colecciones de Request en terminal y CI

> Re-anclado el 2026-12-01 contra `main` (`f2aeac8`), tras la release 0.1.0 de las dos apps.

## Contexto

- **Cadena de scripts** en `packages/host/src/script/` (plataforma): `run-chain.ts` (`ChainDeps`:
  aprobaciones, interruptor, variables, entorno, `startChain`, logger), `chain-entries.ts`,
  `chain-output.ts`, el worker (`start-script-worker.ts`, `run-on-worker.ts`, `run-protocol.ts`,
  `worker-slots.ts`, `serve-scripts.ts`, único archivo fuera de `script` que carga el motor) y
  `script-variables.ts` (memoria por lugar). Ya recibe por parámetro lo del escritorio: aprobaciones
  (`approved-scripts.ts`, `userData`), interruptor (`scripts-switch.ts`) y entorno
  (`script-environment.ts`, escribe con git). Cada app arranca su worker con
  `@mandor/host/script-worker`.
- **Secretos de la sesión**: `host/src/secret/session-secrets.ts`, estado de módulo que todo borde
  lee antes de escribir; `answerRedactor` (`redact-message.ts`) lo usa la cadena.
- **Red**: `host/src/network/network-for.ts` arma proxy y TLS por url con `NetworkDeps` (ajustes en
  `userData`, `resolveProxy` de Electron, entorno, secreto del proxy); `fetch-through.ts` dial por
  `undici`. Solo `system-network-for.ts` toca Electron.
- **Auth**: `host/src/auth/resolve-auth.ts` + `oauth/`: client credentials y refresh puros sobre
  `oauth4webapi`; código con PKCE abre el navegador (`open-in-system-browser.ts`, Electron) y
  escucha en loopback (textos de `@mandor/i18n`); la caché (`token-cache.ts`) cifra con
  `safeStorage`.
- **Alcance de variables**: `host/src/environment/environment-scope.ts` (`EnvironmentPlace` con
  `readSecret`), `variable-snapshot.ts` en `script/`.
- **Envío** en main de Request, `apps/sync/src/main/request/` (~2 800 líneas): `run-send.ts` parte
  del IPC y de `activeRepo()`; `dispatch-item.ts` llama a `sendRequest` de `transport-sync`;
  `failure-of-send.ts` mira `instanceof SyncSendError`. Jar en memoria: `cookies/jar-cookie-port.ts`
  y `trim-jar.ts`; el que persiste por entorno, `cookie-jar-store.ts`. `graphql.handlers.ts` y
  `codegen.handlers.ts` también resuelven y despachan.
- **Orígenes**: `host/src/origin/origins.ts` (`listOrigins`, `rememberOrigin`, `forgetOrigin`) sobre
  `origins.json` del `userData`.
- **Release**: `release.yml` (`workflow_dispatch` con `app` y `channel`) y `tools/publish/`
  (`release-tag.mjs` nombra las apps; `app-paths.mjs` saca del manifiesto qué carpetas cuentan).
- Sin corrida de colección: `pendiente.md` §5, «Runner de colección».

Dolor: CI no corre una colección de Mandor, y nadie corre una colección en orden, ni en la app.
Postman tiene su CLI (con cuenta), Bruno `bru run`, Insomnia `inso`.

Ganancia: `npx @usemandor/cli run <dirección>` en terminal y CI, contra el repo que el usuario ya
sincroniza, con el mismo motor que la app, reporte JUnit y código de salida.

## Decisiones base

- **Un binario `mandor`, paquete npm `@usemandor/cli`, app `apps/cli`.** Este plan: `run` y `ls`.
  `mcp`, `import` y `skill`, plan 03. `mandor` y `mandor-cli` son de otro en npm, y el scope
  `@mandor` también: `mandor` es un usuario de npm (2026-12-03). El paquete va en la organización
  `usemandor`, `@usemandor/cli`.
- **npm público, no GitHub Packages.** GitHub Packages pide token para instalar incluso lo
  público y obliga al scope del dueño (`@joalvm`): `npx` fallaría en todo CI ajeno. Elegido por el
  dueño el 2026-12-01.
- **El motor sale a `packages/runner`, puro.** Ni `host` (Electron) ni una app pueden cargarse
  desde la CLI (`the-two-apps-ignore-each-other`). No va en `@mandor/script`: la ventana importa
  ese barril (editor, dialectos) y `worker_threads` llegaría al renderer. La app se porta igual:
  mismos tests, movidos.
- **Lo del escritorio entra por parámetro**: aprobaciones, interruptor, entorno que escribe con
  git, caché de tokens cifrada, navegador del inicio de sesión, ajustes de red y proxy del sistema,
  jar que persiste, logger, avisos a la ventana. Valor por defecto en `runner`: memoria y nada.
- **Secretos de la sesión viven en `runner`** (estado de módulo, un proceso una sesión); `host` los
  importa de allí. Un solo registro: lo que la cadena y el envío aprenden lo tapa también el log.
- **Transporte**: `runner` nunca carga `transport-sync`; nombra sus tipos (`import type`) y recibe
  `sendRequest`, `withCookieHeader` y `sendReasonOf` (nuevo en `transport-sync`, reemplaza el
  `instanceof` que hoy hace la app). Regla nueva `runner-names-the-transport-it-is-handed`:
  `runner` importa `transport-*` solo como tipo; `no-app-type-choice-outside-apps` lo exceptúa.
  Copiar `SyncRequest`/`SyncResponse` serían ~100 líneas de tipos que derivan; el compilador ya
  comprueba el cableado en cada app.
- **OAuth**: client credentials y refresh corren en `runner` con caché en memoria. Código con PKCE
  necesita `signIn` (navegador + loopback, de `host`): sin él, el request falla con
  `auth-interactive`, que dice usar client credentials o `Bearer {{token}}` con `--var`. Decidido
  el 2026-12-01.
- **Corrida de colección**: orden del árbol, el del lateral; lo que un script fija pasa al
  siguiente request; jar en memoria, nuevo por corrida; `bail` corta al primer fallo; Ctrl+C corta
  el request en vuelo y reporta lo corrido. Sin `setNextRequest`, datasets ni iteraciones
  (`pendiente.md` §6).
- **Resultado tipado** (zod) en `runner`: por request, nombre, camino de nombres, método, estado,
  duración, tests (nombre, pasó, mensaje), consola de sus scripts y error. Salida: 0 verde, 1 algún
  test o request falló, 2 uso mal escrito, 130 Ctrl+C.
- **Salida para personas, por defecto** (decidido el 2026-12-02, tras mirar `bru`): en una
  terminal, encabezado (workspace, entorno, cuántos requests), spinner en el request que corre,
  línea final con método, nombres, estado con su texto (`200 OK`, color por rango) y tiempo; tests,
  error y consola de scripts debajo; al cerrar, los fallos repetidos y una tabla de totales. Nunca
  pregunta. Sin TTY, con `CI` o `TERM=dumb`, nada se redibuja; sin TTY o con `NO_COLOR`, sin
  color (`styleText`). `ls`, árbol con guías.
- **Salida para agentes**: `--json` en `run` y `ls`, un documento en stdout y nada más; los
  avisos, a stderr. Archivos de CI: `--out <dir>` escribe `mandor-results.json` y
  `mandor-junit.xml`; `--reporter json|junit` deja uno.
- **Filtro por tags**: `--tags` corre solo los requests con alguno; `--exclude-tags` quita los que
  tienen alguno. Tags del item, los que trae un import o el YAML. Si el filtro deja la dirección sin
  requests, salida 2: un tag mal escrito no deja verde un CI.
- **Secretos en la CLI**: valor solo de `--var nombre=valor` o de `MANDOR_VAR_<NOMBRE>`
  (mayúsculas; lo que no es letra ni dígito pasa a `_`; dos nombres que caen en la misma salen 2
  con ambos). Nunca del disco: `safeStorage` es del escritorio. Nunca impreso: todo reporte
  redacta. Sin valor, `{{nombre}}` queda literal y el request sale igual.
- **Entorno**: `--env <nombre>` elige un entorno del workspace; `--var` pisa cualquier variable.
- **Red en la CLI**: proxy de `HTTP(S)_PROXY`/`NO_PROXY` (modo `environment`), autoridades del
  runtime más `NODE_EXTRA_CA_CERTS` y `--cacert <archivo>` (repetible). `--insecure` apaga la
  verificación TLS de cada request de la corrida, como `bru --insecure`. No lee los ajustes de red
  de la app (su clave de proxy está en `safeStorage`).
- **Scripts corren**: escribir `mandor run` es el consentimiento, como `bru run`. Mismo QuickJS en
  worker, mismos límites. `--no-scripts` los salta. Sin aprobaciones: son del escritorio.
- **Repos**: por defecto, los orígenes de la máquina (`origins.json` de cada app; ruta calculada
  sin Electron: carpeta de datos del sistema + nombre de la app, como la arma Electron). En CI,
  `--repo <carpeta>`, repetible. `origins.json` baja de `host` a `store-fs`.
- **Direcciones por nombre**: `mandor run "<workspace>/<colección>[/<carpeta>…][/<request>]"`, o
  `--id`. Ambiguo: salida 2 con los candidatos. `mandor ls [dirección]` lista nombres e ids;
  `--json` para máquinas.
- **Realtime**: `ls` lee sus repos; `run` no, ejecutar un socket espera escenarios (`pendiente.md`
  §5). Fila nueva en la tabla de diferencias de `mandor.md`.
- **Textos de la CLI en inglés**, como `git` y `npm`. `@mandor/i18n` es de ventana.
- **Build**: Vite 8 en modo SSR → `dist/mandor.mjs` (`#!/usr/bin/env node`), el worker de scripts
  al lado; QuickJS ya va en un solo archivo (`@jitl/quickjs-singlefile-cjs-release-sync`). Todo
  `@mandor/*` y las librerías dentro: `dependencies` publicadas vacías. `engines.node` ≥22.19 (lo
  pide `undici` 8): las LTS de los CI ajenos, no la 26 del repo.
- **Publicación por el mismo `release.yml`**, `app=cli`: plan con versión y notas de sus commits,
  `npm pack`, humo del tarball instalado en Linux y Windows con Node 22, borrador con el tarball y
  `npm publish` tras la aprobación en el environment `release`; beta → dist-tag `next`, estable →
  `latest`. Publicador de confianza (OIDC): procedencia automática, sin token guardado. Decidido
  el 2026-12-01.

## No entra aquí

- MCP, `import` y skill: plan 03.
- Runner de colección dentro de la app: cuando alguien lo pida. El núcleo queda en `runner`.
- Ejecutar Realtime: escenarios, `pendiente.md` §5.
- `setNextRequest`, datasets, iteraciones: `pendiente.md` §6.
- Inicio de sesión OAuth con navegador desde la CLI: decidido que no.
- Leer `safeStorage` o los ajustes de red de la app desde la CLI: nunca.

## Librerías antes que código

| Pieza                                                                                 | Candidata                                                     | Decisión                                                                                                                                                              |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Argumentos                                                                            | `node:util` `parseArgs`; commander, yargs                     | Nativo. Subcomandos y flags caben; sin dependencia                                                                                                                    |
| Colores                                                                               | `node:util` `styleText`; chalk, picocolors                    | Nativo; respeta `NO_COLOR` y TTY                                                                                                                                      |
| Spinner                                                                               | `ora` 10.0.0, `nanospinner` 1.2.2 (MIT)                       | No entran: un renglón que se redibuja con `                                                                                                                           |
| `y un temporizador. Sin selector (decidido 2026-12-02),`@clack/prompts` 1.9.0 tampoco |
| Tabla                                                                                 | `cli-table3` 0.6.5 (MIT, sin publicar desde 2024-05)          | No entra: dos columnas de ancho fijo                                                                                                                                  |
| Estado                                                                                | `node:http` `STATUS_CODES`                                    | Nativo: el texto de cada código                                                                                                                                       |
| JUnit                                                                                 | `junit-report-builder` 5.1.2 (MIT)                            | No entra: arrastra `lodash`, `make-dir` y `xmlbuilder` para unas 40 líneas de XML. A mano, con escape probado contra nombres hostiles (`<`, `&`, comillas, controles) |
| Bundle                                                                                | Vite 8.3.8 en modo SSR                                        | Se reusa: ya construye las apps                                                                                                                                       |
| HTTP                                                                                  | `undici` 8.13.0 vía `transport-sync`                          | Se reusa                                                                                                                                                              |
| Scripts                                                                               | `quickjs-emscripten-core` 0.32.0 vía `script`                 | Se reusa                                                                                                                                                              |
| Cookies                                                                               | `tough-cookie` (ya en `apps/sync`)                            | Se reusa; baja a `runner` con el jar en memoria                                                                                                                       |
| OAuth                                                                                 | `oauth4webapi` 3.8.8 (ya en `host`)                           | Se reusa; baja a `runner` con client credentials y refresh                                                                                                            |
| Publicar                                                                              | `npm publish` con publicador de confianza (OIDC, npm ≥11.5.1) | Sin token guardado; procedencia automática (repo público)                                                                                                             |

Ninguna dependencia nueva del registro.

## Las dos apps

| Pieza                | Dónde vive | Quién la usa                        |
| -------------------- | ---------- | ----------------------------------- |
| Cadena de scripts    | `runner`   | main de las dos apps, CLI           |
| Red, auth, variables | `runner`   | main de las dos apps, CLI           |
| Envío de un request  | `runner`   | main de Request, CLI                |
| Corrida de colección | `runner`   | CLI; la app cuando la pida          |
| Orígenes             | `store-fs` | `host`, CLI                         |
| `ls`                 | `apps/cli` | repos de las dos apps               |
| `run`                | `apps/cli` | Request; Realtime espera escenarios |

## Criterios de entrada

- `packages/runner`: puro, con consumidores reales hoy, main de las dos apps (scripts, red,
  variables) y main de Request (envío); la CLI es el tercero. Ya figura en el horizonte del mapa
  del proyecto.
- `apps/cli`: raíz nueva, proceso Node sin Electron. Entra en las herramientas que enumeran apps
  (turbo, depcruise, knip, globs de test, typecheck, `release-tag.mjs`). El test de manifiestos de
  apps aprende que `dependencies` de la CLI es lo que su bundle carga en ejecución: nada.
- Ninguna librería nueva.

### [x] Fase 1: Cadena de scripts en `runner`

**Objetivo.** Las dos apps corren scripts desde `runner`; `host` ya no tiene la cadena ni el
worker.

```check
file packages/runner/package.json
exports @mandor/runner runChain
exports @mandor/runner sessionSecrets
file packages/runner/src/script/run-chain.ts
tested packages/runner/src/script/run-chain.ts
no-file packages/host/src/script/run-chain.ts
no-file packages/host/src/secret/session-secrets.ts
contains apps/sync/src/main/script-worker.ts "@mandor/runner/script-worker"
contains apps/async/src/main/script-worker.ts "@mandor/runner/script-worker"
contains .dependency-cruiser.cjs "packages/runner/src/testing/in-process-script-worker"
```

**Cambios.**

- Nace `runner` (deps `schema`, `script`, `vars`): `script/` con cadena, orden y salida
  (`run-chain`, `chain-entries`, `chain-output`, `approval-key`), worker y protocolo
  (`start-script-worker`, `run-on-worker`, `run-protocol`, `run-deadline`, `worker-slots`,
  `worker-events`, `script-link`, `send-reply`, `serve-scripts`) y `script-variables`. Subrutas
  `script-worker` y `testing/script-worker`, que `host` pierde.
- `secret/session-secrets` y `secret/redact-message` enteros a `runner`: la cadena redacta su
  respuesta con ellos, y el logger, el IPC y la exportación de `host` leen de allí.
- Tipos de lo que entra (`ScriptApprovals`, `ChainEnvironment`, `ChainLogger`, `ScriptSender` y el
  interruptor de scripts) los declara `runner`; `host` los cumple con lo que ya tiene y deja de
  declarar `ScriptSender`. Quedan en `host`: `approved-scripts`,
  `scripts-switch`, `script-environment`, `script-send` (fase 2) y `scripts.handlers`.
- Main de las dos apps: su worker apunta a `runner`; `host` y main de Request importan la cadena
  de `runner`.
- `engine-loads-only-in-the-worker` e `in-process-worker-only-in-tests`: rutas nuevas, mismo nombre
  y motivo.
- Tests de lo movido se mudan con ello. Cobertura 100 % (paquete puro), o suelo con motivo en
  `vitest.config.ts` si el hilo real no se cubre en node.

**No hacer.** Red, auth, envío. CLI.

**Cierre.** `npm run ci:test -- packages/runner/tests packages/host/tests/script`, luego
`npm run ci:check -- packages/runner packages/host apps/async apps/sync tools` y `npm run ci:verify`
(paquete nuevo toca herramientas). Con cada app abierta: un script con `test` corre y su resultado
se ve como antes.

### [x] Fase 2: Red, auth y variables en `runner`

**Objetivo.** Lo que resuelve un request antes de enviarlo corre sin Electron.

```check
exports @mandor/runner networkFor
exports @mandor/runner resolveAuth
exports @mandor/runner environmentScope
exports @mandor/runner newScriptSender
file packages/runner/src/auth/resolve-auth.ts
tested packages/runner/src/auth/resolve-auth.ts
no-file packages/host/src/auth/resolve-auth.ts
no-file packages/host/src/environment/environment-scope.ts
no-file packages/host/src/network/fetch-through.ts
no-file packages/host/src/script/script-send.ts
```

**Cambios.**

- `runner/network/`: `networkFor` con sus dependencias por parámetro (lector de ajustes, que se
  lee en cada marcado; proxy del sistema; entorno; contraseña del proxy y passphrase de cada
  certificado como funciones), `fetch-through`, `environment-proxy`, `host-matches`, `pac-proxy`,
  errores. Quedan en `host`: `system-network-for` (Electron, llavero), `network-store` (`userData`
  y nombres de las claves del llavero), handlers y diálogo.
- `runner/script/script-send` (el `sendRequest` de un script) y `variable-snapshot`.
- `runner/environment/`: `environment-scope`, `environment-secret-values`, `environment-secret-key`
  y `ReadSecretValue`.
- `runner/auth/`: `resolve-auth`, `token-for`, client credentials, refresh, servidor, clave,
  vuelo. Entran por parámetro, como `OAuthAccess`, la caché (`TokenStore`; `memoryTokenStore` para
  quien no tiene disco) y `signIn` (código con PKCE; sin él, `auth-interactive`, código nuevo en
  `@mandor/ipc` con su texto en `i18n`). Quedan en `host`: `systemOAuthAccess` (`token-cache` en
  disco y `code-pkce` con el navegador del sistema), `loopback-callback`, `authorization-url`,
  `open-in-system-browser` y los handlers.
- Main de las dos apps y `host` llaman a lo movido; nada cambia de conducta.
- Tests se mudan; los de `auth` contra un servidor de tokens local (`node:http`).

**No hacer.** Envío de request. Colección. CLI.

**Cierre.** `npm run ci:test -- packages/runner/tests packages/host/tests`, luego
`npm run ci:check -- packages/runner packages/host packages/ipc packages/i18n apps/async apps/sync`.
Con Request abierta: un request con OAuth client credentials y otro con PKCE piden y usan su
token como antes.

### [x] Fase 3: Envío de un request en `runner`

**Objetivo.** Main de Request envía por `runner`; nada del envío queda pegado a la app.

```check
exports @mandor/runner sendItem
exports @mandor/runner dispatchItem
exports @mandor/transport-sync sendReasonOf
file packages/runner/src/request/send-item.ts
tested packages/runner/src/request/send-item.ts
no-file apps/sync/src/main/request/resolve-request.ts
no-file apps/sync/src/main/request/send-chain.ts
no-file apps/sync/src/main/cookies/jar-cookie-port.ts
contains .dependency-cruiser.cjs "runner-names-the-transport-it-is-handed"
```

**Cambios.**

- `runner/request/`: resolver variables y auth, plantillas, cuerpo, scripts antes y después,
  efectos, despacho, respuesta tipada, desborde a disco y retención de cuerpos, error de envío.
  `sendItem(deps, place, input, signal)` es `run-send` sin IPC ni `activeRepo()`.
- `runner/cookies/`: el puerto del jar (`jar-cookie-port`, `trim-jar`, `same-site-of`) y el
  contrato `CookieJars`, que presta una sesión por lugar y la cierra al terminar el envío.
  `memoryCookieJars` vive en runner para la corrida de colección. Queda en la app el que persiste
  por entorno (`createCookieJarStore`, que cumple `CookieJars`) y sus handlers.
- `transport-sync` exporta `sendReasonOf(error)`. runner nombra su forma como `SyncTransport` y no
  la carga: main de Request la elige en `request/sync-transport.ts` (`SYNC_TRANSPORT`) y la CLI
  pasará la misma. `failureOfSend(error, reasonOf)` recibe el lector del transporte.
- `failureOfRun` (lo que no es del transporte: auth, script, variables) vive en runner; el
  `failureOf` de host le delega.
- Depcruise: `runner-names-the-transport-it-is-handed` (runner/src importa `transport-*` solo como
  tipo) y `no-app-type-choice-outside-apps` exceptúa runner; fila en `CONTRIBUTING.md`. La guarda
  de redacción mira `packages/runner/src`.
- Main de Request: `request.handlers`, `graphql` y `codegen` llaman a `runner`; quedan la ventana
  de body, guardar body, avisos a la ventana, el log de envíos y el jar que persiste.
- Tests del envío se mudan, contra servidor HTTP real local (`node:http`), no dobles de `undici`;
  los de main de Request quedan como contrato del cableado (`request.handlers`, historia,
  GraphQL, codegen con cabeceras heredadas).

**No hacer.** Colección. CLI.

**Cierre.** `npm run ci:test -- packages/runner/tests apps/sync/tests/unit-node/main`, luego
`npm run ci:check -- packages/runner packages/transport-sync apps/sync .dependency-cruiser.cjs` y
`npm run ci:local` (e2e de Request con envío real). Con Request abierta: enviar, ver respuesta,
tests, cookies y GraphQL como antes.

### [x] Fase 4: Corrida de colección

**Objetivo.** `runner` corre una colección, carpeta o request en orden y devuelve un resultado
tipado.

```check
exports @mandor/runner runCollection
exports @mandor/runner collectionRunSchema
file packages/runner/src/collection/run-collection.ts
tested packages/runner/src/collection/run-collection.ts
```

**Cambios.**

- Orden del árbol con `store-fs`. Variables que fija un script pasan al siguiente (una
  `ScriptVariables` por corrida). Jar en memoria por corrida. `bail` y señal de corte.
- Resultado zod: request a request y totales; nombres, nunca rutas de disco.
- Progreso por evento (empieza, termina) para que la CLI pinte en vivo.
- Tests node contra servidor local: orden, paso de variables, test que falla, error de red, corte
  a mitad, `bail`, `auth-interactive`. Cobertura 100 %.

**No hacer.** Reportes. CLI. Runner en la app.

**Cierre.** `npm run ci:test -- packages/runner/tests/collection`, luego
`npm run ci:check -- packages/runner`.

### [x] Fase 5: `mandor ls` y `mandor run`

**Objetivo.** Desde terminal o CI, `mandor` lista y corre colecciones de un repo y sale con código
y reporte.

```check
file apps/cli/package.json
contains apps/cli/package.json "@usemandor/cli"
file apps/cli/src/run/run-command.ts
tested apps/cli/src/run/run-command.ts
file apps/cli/src/list/list-command.ts
tested apps/cli/src/list/list-command.ts
file apps/cli/src/report/junit-report.ts
tested apps/cli/src/report/junit-report.ts
exports @mandor/store-fs listOrigins
no-file packages/host/src/origin/origins.ts
matches .github/workflows /node-version: ['"]?22/
file apps/cli/src/report/live-line.ts
tested apps/cli/src/report/live-line.ts
contains apps/cli/src/run/run-options.ts "exclude-tags"
contains apps/cli/src/run/run-options.ts "cacert"
contains apps/cli/src/run/run-options.ts "json:"
contains packages/runner/src/collection/collection-run.ts "chainLogSchema"
```

**Cambios.**

- `apps/cli`: entrada con `parseArgs`, subcomandos `run` y `ls`, `--help` y `--version`, errores
  en inglés.
- Orígenes de las dos apps por la carpeta de datos del sistema, o `--repo`. `origins.json` en
  `store-fs`, movido desde `host`.
- `run`: dirección o `--id`, `--env`, `--var`, `MANDOR_VAR_*`, `--bail`, `--no-scripts`,
  `--tags`, `--exclude-tags`, `--insecure`, `--cacert`, `--json`, `--out` y `--reporter json|junit`.
  Llama a `runCollection` con `transport-sync`, red de Node y sin aprobaciones.
- `runner`: el paso lleva método y consola de scripts; la corrida filtra por tags y apaga la
  verificación TLS con `insecure`.
- `ls`: árbol con guías de workspaces, colecciones, carpetas e items (método y tags) de las dos
  apps; `--json`.
- Reportes: terminal en vivo (spinner, estado con texto, consola, fallos al final, totales); JSON =
  el resultado zod; JUnit a mano, con escape probado y la consola en `system-out`.
- Redacción: ningún reporte imprime un valor secreto. Centinela en test, por los tres reportes.
- Build SSR: `mandor.mjs` y worker; `bin` y `files` en el manifiesto. Herramientas que enumeran
  apps la aprenden.
- Job de CI en Node 22: tests node de `apps/cli` y `runner`, más humo del binario construido
  contra un servidor local. Solo si el PR toca `apps/cli`, `runner` o lo que importan;
  `timeout-minutes`.
- `mandor.md`: fila de diferencias (Realtime sin `run`) y sección de la CLI. README (es y en):
  «Correr en terminal y CI», con un ejemplo de GitHub Actions.

**No hacer.** Publicar. MCP.

**Cierre.** `npm run ci:test -- apps/cli/tests packages/store-fs/tests/origin`, luego
`npm run ci:check -- apps/cli packages/runner packages/store-fs packages/host tools` (ESLint
ignora `.github` entero y falla si se le pasa) y `npm run ci:verify`. Con
el build: `ls` lista los orígenes de la máquina; `run` de una colección de ejemplo sale 0 y escribe
JUnit.

### [x] Fase 6: Publicación en npm por `release`

**Objetivo.** El botón `release` con `app=cli` publica `@usemandor/cli` en npm tras la aprobación,
con procedencia y sin token guardado.

```check
contains .github/workflows/release.yml "options: [request, realtime, cli]"
contains .github/workflows/release.yml "registry-url: https://registry.npmjs.org"
contains .github/workflows/release.yml "tools/publish/npm-publish.mjs"
contains tools/publish/npm-publish.mjs "--ignore-scripts"
contains tools/publish/release-tag.mjs "Mandor CLI"
contains apps/cli/package.json "publishConfig"
absent apps/cli/package.json "private"
file apps/cli/README.md
contains apps/cli/vite.config.ts "bundledPackages"
contains tools/cli/smoke-cli.mjs "THIRD-PARTY-NOTICES.txt"
contains docs/specs/mandor.md "npm trust github"
```

**Cambios.**

- `release-tag.mjs`: `cli` → carpeta `apps/cli`, producto `Mandor CLI`, tag
  `cli-v<x.y.z>[-beta.<n>]`. Cada app dice qué entrega (`installers` o `npm`), su feed y su
  paquete. Versión y notas por `release-plan.mjs` desde los commits que alcanzan `apps/cli`.
- `release.yml`: los jobs de instaladores solo con `ships == 'installers'`. Con `npm`: `pack`
  (versión del plan escrita antes del build, manifiesto sin `devDependencies` ni `scripts`,
  `npm pack`), humo del tarball instalado con `--global` en Linux y Windows con el Node mínimo del
  manifiesto, borrador con el tarball, `SHA256SUMS` y la atestación, nunca la última release del
  repo; publish en el environment `release` por OIDC (`id-token: write`, `registry-url`, sin
  token) con `tools/publish/npm-publish.mjs`, y después el tag. Sin feed: el updater no aplica.
  Permisos mínimos, `timeout-minutes`.
- `npm-publish.mjs`: publica el tarball del borrador con `--tag next` (beta) o `latest` (estable),
  `--access public` y `--ignore-scripts`. Una versión que npm ya tiene con los mismos bytes no se
  republica (la primera, a mano; o una corrida que falló después); con otros bytes, falla.
- Manifiesto publicable: sin `private`, `publishConfig` (`access: public`), `repository` exacto
  (lo exige la procedencia), `license`, `files`, `engines`; README del paquete en inglés.
- Avisos: la CLI empaqueta librerías ajenas y las lleva con sus licencias, como las apps. El build
  anota lo que empaqueta (`bundledPackages`) y `write-notices.mjs node` escribe
  `dist/THIRD-PARTY-NOTICES.txt` y copia `LICENSE` a su lado. El humo comprueba que el paquete
  instalado los trae.
- `mandor.md` §Publicación: la CLI, y la puerta externa una sola vez, a mano: org `usemandor` en
  npmjs.com, primera versión publicada por el dueño desde el tarball del primer borrador (npm exige
  que el paquete exista antes de atarlo) y `npm trust github @usemandor/cli --file release.yml --repo
joalvm/mandor --env release --allow-publish` (npm ≥11.15), que caduca si no publica en dos días.

**No hacer.** MCP. Skill.

**Cierre.** `npm run ci:test -- tools/tests` y `npm run ci:check -- apps/cli tools` (ESLint no
recibe `.github` ni `docs`: los ignora y falla), luego el gate de integración
(`npm run ci:local`) sobre el último commit. Tras el merge: `release` con `app=cli` y `channel=beta`
llega a la espera de aprobación; tras ella, `npx @usemandor/cli@next --version` responde en una
máquina limpia.

## Deudas

Ninguna todavía.
