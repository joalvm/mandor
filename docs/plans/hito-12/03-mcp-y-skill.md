# Plan 03 — Un agente registra y prueba requests por MCP, con una skill que le enseña

> Escrito el 2026-11-22; re-anclado el 2026-12-01 contra `main` (`f2aeac8`). Pide el plan 02 hecho
> (`runner`, `apps/cli`, publicación por `release` con `app=cli`).

## Contexto

- `pendiente.md` §6 dejó decidido el MCP: proceso Node sin Electron, stdio, multi repo, capacidades
  apagadas por defecto (`--allow-execute`, `--allow-secrets-env`, `--commit`), tool oculta sin su
  flag, envío solo al destino de un item que existe, `expectedHash` para no pisar a la app abierta,
  nunca push, nunca devuelve un secreto, nunca ejecuta scripts. Paquete `mcp` más `apps/mcp`.
- Este plan corrige dos puntos de §6:
    - Ni paquete `mcp` ni `apps/mcp`: el servidor es `mandor mcp`, de `apps/cli` (plan 02). Lo que
      comparte con el escritorio ya es puro (`runner`, `store-fs`, `interop-*`); un paquete `mcp`
      tendría un consumidor y nada que repartir.
    - Scripts: «nunca» pasa a «solo con `--allow-scripts`». Los tests viven en scripts: un agente que
      prueba sin ellos ve estado y body, no si la API cumple. Confirmado por el dueño el
      2026-11-22.
    - Commit: `--commit` desaparece. Lo que la CLI o el MCP escriben en un origen de la máquina
      se commitea al terminar, un commit, con el armador de mensajes de la app: con la app
      cerrada nadie más lo commitea, y la sincronización espera un árbol limpio. En una carpeta
      de `--repo` (un CI), git es del job: nada se commitea. Nunca push: empuja la app. Confirmado
      por el dueño el 2026-12-02.
- Import vive en `packages/host/src/import/` (~1 200 líneas). Puro sobre `interop-core` y
  `store-fs`: `apply-plan`, `write-*-entry`, `carried-settings`, `own-collection`,
  `import-existing`, `global-clashes`, `held-secrets`, `free-workspace-name`,
  `folder-import-taken-error`. Pegado al IPC o a Electron: `plan-builder` (handler con
  `checked-request` y `rooted-handler`), `import-target` (`activeRepo`), `keep-imported-secrets`
  (`safeStorage`), `system-open-dialog`, `read-in-worker` y `serve-import-reads` (worker de lectura,
  `@mandor/host/import-worker`), `import.handlers`. `read-import.ts` lee en el hilo que lo llama.
- Escrituras de items en `store-fs`, sin control de concurrencia: escribe lo que recibe.
- La app vigila el repo del origen abierto (`watchRepo` de `store-fs`): lo que escribe otro proceso
  le llega como cambio externo.

Dolor: un agente que acaba de escribir un endpoint no puede dejarlo registrado en Mandor ni
probarlo; el usuario copia a mano. Postman tiene MCP propio, atado a su nube.

Ganancia: el agente lee el repo, registra requests, importa un spec, envía y lee tests, sin cuenta
ni nube; una skill le enseña a hacerlo bien a la primera.

## Decisiones base

- **`mandor mcp`**: servidor MCP por stdio con `@modelcontextprotocol/server` (SDK v2, spec
  2026-07-28). Sin HTTP remoto. Se añade con `claude mcp add mandor -- npx -y @usemandor/cli mcp`.
- **Tres familias de tools**:
    - Leer, siempre: workspaces, colecciones, árbol, item, entornos (secreta = nombre y marca, nunca
      valor), docs.
    - Registrar, siempre: crear colección y carpeta; crear y editar request, mensaje y conexión
      (tools aparte para crear y para editar); importar un archivo a un workspace. Toda edición
      pide el `expectedHash` del item leído: distinto, error «cambió desde que lo leíste» y nada se
      pisa.
    - Borrar, siempre: items y conexiones en lote, cada uno con su `expectedHash`; si uno cambió,
      no se borra ninguno. Una carpeta solo vacía. Un commit por cosa borrada, como la app: el
      historial del origen la conserva. Las tools que quitan algo llevan `destructiveHint`. Confirmado
      por el dueño el 2026-12-02: un agente que creó de más deshace lo suyo sin pedirle al usuario.
    - Ejecutar, con `--allow-execute`: enviar un item que existe y correr una colección (`runner`).
      El destino es el del item: lo que sale a la red quedó escrito antes en el repo, a la vista del
      usuario.
- **Secretos**: sin `--allow-secrets-env`, ejecutar no resuelve secretos (`{{nombre}}` literal). Con
  él, toma `MANDOR_VAR_*` del entorno del proceso, que el usuario pone en la config de su cliente.
  Nunca de `safeStorage`. Nunca en una respuesta: todo lo que vuelve al agente, body incluido, sale
  redactado. El agente puede pasar `variables` para un envío, como `--var`: por encima del entorno,
  y un nombre marcado secreto sigue secreto (decidido por el dueño el 2026-12-03).
- **Respuesta de enviar**: estado, headers y body; el body se corta a 32 KB con aviso y tamaño
  total, y el runner entrega la respuesta en el evento `finished`, ya redactada. El JSON de
  `mandor run` no cambia (decidido por el dueño el 2026-12-03).
- **OAuth**: como `run` (plan 02): client credentials y refresh en memoria; código con PKCE falla
  con `auth-interactive`.
- **Scripts**: apagados; `--allow-scripts` los enciende al ejecutar (mismo QuickJS, mismos límites).
  Sin él, el resultado lista los scripts saltados.
- **Commit**: en un origen de la máquina, lo escrito se commitea al terminar, un commit con el
  armador de mensajes de la app (paquete `git`), solo la carpeta tocada: `.mandor/` y lo ajeno
  quedan fuera. Si git lo rechaza (la app abierta guardando), el cambio queda en disco, la
  respuesta lo dice y la app lo commitea por `watchRepo`. En una carpeta de `--repo`, nada. Nunca
  push.
- **Tool oculta sin su flag**: el listado no la nombra; llamarla igual es herramienta desconocida.
- **Repos**: orígenes de la máquina, `--origin <nombre>` o `--repo` repetible, como `run`; se
  releen en cada llamada, así lo que la app crea mientras el servidor corre está en la siguiente.
- **Realtime**: leer y registrar conexiones y eventos, sí; ejecutar, no (escenarios,
  `pendiente.md` §5).
- **Import sin Electron**: lo puro baja de `host` a `store-fs`, entidad `import/`: es escribir el
  repo desde un IR. Armar el plan pasa a función (`buildImportPlan`), sin IPC; aplicarlo,
  `applyImportPlan`. Lugar de destino (repo, workspace) y secretos entran por parámetro. En `host`
  quedan el diálogo, el worker de lectura, los secretos en `safeStorage`, el destino del origen
  activo y los handlers. Sin `safeStorage` (CLI, MCP), un secreto importado queda con nombre y sin
  valor, y la respuesta lo cuenta.
- **`mandor import <archivo> --workspace <nombre>`**: mismo camino, para el CI que mantiene una
  colección al día desde un spec. Lee en su hilo (`read-import`): un archivo y el proceso termina.
  El workspace dice la app; la app dice qué formatos valen. La CLI lista sus formatos como cada main
  lista los suyos: `host` no nombra ninguno.
- **Skill `mandor`**: para el agente de quien usa Mandor, no para desarrollarlo: le enseña a hacer
  su trabajo con la CLI y el MCP (decidido por el dueño el 2026-12-03).
  `apps/cli/skill/mandor/SKILL.md`, en inglés (lo que leen los agentes). Enseña: buscar (`ls`,
  `list_*`), leer antes de escribir, `expectedHash`, direcciones por nombre e ids, importar, el
  ciclo de probar (registrar → ejecutar → leer tests), `mandor run` en CI, qué abre cada flag y que
  no se rodea con la CLI, y qué nunca pedir (secretos).
- **Se publica en skills.sh y se instala como toda skill**: `npx skills add joalvm/mandor`, que
  corre la persona. La CLI no escribe nada en sus carpetas sin que lo pida, así que no hay
  `mandor skill install`; `mandor --help` y `mandor mcp --help` terminan con ese comando
  (decidido por el dueño el 2026-12-03). skills.sh lista una skill cuando alguien la instala de un
  repo público; no hay registro aparte. `skills.sh.json` en la raíz suma `./apps/cli/skill` a la
  búsqueda de la CLI de skills, y las de `skills/` (desarrollar Mandor) llevan
  `metadata.internal: true`: así `mandor` es la única que ofrece. Leído en el código de
  `vercel-labs/skills` (`src/skills/discovery.ts`, `src/sources/skills-sh.ts`).
- **Versión**: la que trae MCP, import y skill sale por `release` con `app=cli` (plan 02, fase 6).

## No entra aquí

- MCP remoto por HTTP: cuando alguien lo pida; abre autenticación y red.
- Ejecutar Realtime: escenarios, `pendiente.md` §5.
- Aprobaciones de scripts compartidas entre app y CLI: nunca; son consentimientos distintos.
- Leer `safeStorage` desde CLI o MCP: nunca.
- Push desde el MCP: nunca.

## Librerías antes que código

| Pieza          | Candidata                                                     | Decisión                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MCP            | `@modelcontextprotocol/server` 2.4.0 (Apache-2.0, 2026-10-23) | Entra, solo en `apps/cli`. Deps `zod` ^4.2 y `@modelcontextprotocol/core`; subruta `./stdio`. El v1 (`@modelcontextprotocol/sdk` 1.32.2) arrastra `express` y `hono` para un servidor que solo habla stdio: no entra |
| Cliente test   | `@modelcontextprotocol/client` 2.4.0 (Apache-2.0, 2026-10-23) | Solo `devDependencies`: los tests hablan con el servidor como un agente                                                                                                                                              |
| Hash           | `node:crypto`                                                 | Nativo                                                                                                                                                                                                               |
| Publicar skill | skills.sh (`npx skills add`)                                  | Canal estándar, sin dependencia: el agente de la persona la instala desde el repo. Copiarla con `node:fs` desde la CLI no entra: escribiría en carpetas del usuario sin que lo pida                                  |
| Commit         | `@mandor/git` (`simple-git`)                                  | Se reusa, con su guarda de push                                                                                                                                                                                      |

## Las dos apps

| Pieza            | Dónde vive                  | Quién la usa                    |
| ---------------- | --------------------------- | ------------------------------- |
| Import puro      | `store-fs`                  | `host` (las dos apps), CLI, MCP |
| `expectedHash`   | `store-fs`                  | MCP                             |
| Leer y registrar | `apps/cli` sobre `store-fs` | repos de las dos apps           |
| Ejecutar         | `apps/cli` sobre `runner`   | Request; Realtime espera §5     |

## Criterios de entrada

- Ningún paquete nuevo: el servidor vive en `apps/cli`; el import baja a `store-fs`, que ya escribe
  el repo. `store-fs` gana `@mandor/interop-core` (puro, solo `schema`): sin ciclo.
- `@modelcontextprotocol/server`: solo en `apps/cli`, con regla de depcruise que lo diga en su
  nombre (`mcp-sdk-lives-in-the-cli`). Al bundle: `dependencies` publicadas siguen vacías.

### [x] Fase 1: Import sin Electron y `mandor import`

**Objetivo.** El import corre igual en la app y en la CLI; `mandor import` escribe un spec en un
workspace.

```check
file packages/store-fs/src/import/apply-import-plan.ts
tested packages/store-fs/src/import/apply-import-plan.ts
exports @mandor/store-fs applyImportPlan
exports @mandor/store-fs buildImportPlan
no-file packages/host/src/import/apply-plan.ts
no-file packages/host/src/import/write-entry.ts
file apps/cli/src/import/import-command.ts
tested apps/cli/src/import/import-command.ts
```

**Cambios.**

- `store-fs/import/`: armar el plan contra el disco (`buildImportPlan`) y aplicarlo
  (`applyImportPlan`), con las escrituras por clase de entrada. Secretos y destino entran por
  parámetro.
- `host` queda con diálogo, worker de lectura, secretos en `safeStorage`, destino del origen activo
  y handlers; llama a `store-fs`. La app se porta igual: mismos tests de import, movidos.
- CLI: `mandor import <archivo> --workspace <nombre>`, con `--prune`, `--dry-run` y `--json`.
  Entra al workspace como la puerta «colección» de la app; un formato que solo crea workspaces se
  rechaza con la app que lo importa. Salida con lo que entró, lo que quedó fuera y por qué, y los
  secretos sin valor; un commit en orígenes de la máquina.
- Paridad: un test de `tools` compara formatos y lo que guarda cada app con los de la CLI.

**No hacer.** MCP.

**Cierre.** `npm run ci:test -- packages/store-fs/tests/import packages/host/tests/import apps/cli/tests`,
luego `npm run ci:check -- packages/store-fs packages/host apps/cli` y `npm run ci:local` (e2e de
import en las dos apps).

### [x] Fase 2: MCP que lee y registra

**Objetivo.** Un agente lista, lee, crea, edita e importa por MCP sin pisar lo que cambió en disco.

```check
contains apps/cli/package.json "@modelcontextprotocol/server"
file apps/cli/src/mcp/mcp-server.ts
tested apps/cli/src/mcp/mcp-server.ts
exports @mandor/store-fs contentHashOf
exports @mandor/store-fs ChangedOnDiskError
contains .dependency-cruiser.cjs "mcp-sdk-lives-in-the-cli"
```

**Cambios.**

- `store-fs`: hash del contenido leído (`contentHashOf`, sha256 en 16 hex), lectura con hash
  (`readHashed`), edición que compara antes de escribir (`editItem`, `editConnection`,
  `unchangedText`) y `ChangedOnDiskError`. Bajan de `host` `repoRelative` y `collection-places`
  (`nodePlaces`, `itemPlace`, `orderPlace`, `isFolder`): las rutas exactas de un commit.
- `mandor mcp`: stdio, 18 tools con esquemas zod y descripciones pensadas para un agente (qué
  devuelve, qué pide, qué error espera):
    - leer: `list_workspaces`, `list_items`, `get_item`, `list_environments`, `list_connections`,
      `list_docs`, `get_doc`;
    - registrar: `create_collection`, `create_folder`, `create_request`, `update_request`,
      `create_message`, `update_message`, `create_connection`, `update_connection`,
      `import_document`;
    - borrar: `delete_items`, `delete_folder`.
      Ids `<workspace>/<ruta>`, como `ls`. Todo item y conexión leídos llevan su hash; lo escrito
      devuelve el nuevo. Lo enviado se valida con el esquema con que la app lee sus archivos.
- Commit por cambio en un origen de la máquina, solo las rutas tocadas, con el armador de mensajes
  de la app (`commitChange`, compartido con `mandor import`); escrituras en serie por repo. Nunca
  push.
- Depcruise: el SDK solo desde `apps/cli`; fila en `CONTRIBUTING.md`.
- Tests: cliente MCP del SDK contra el servidor en proceso, repo temporal real; carrera de
  `expectedHash` (otro proceso escribe entre leer y editar); ningún valor secreto en ninguna
  respuesta.

**No hacer.** Ejecutar.

**Cierre.** `npm run ci:test -- apps/cli/tests packages/store-fs/tests`, luego
`npm run ci:check -- apps/cli packages/store-fs .dependency-cruiser.cjs`. Con Claude Code: añadir el
servidor, pedirle que registre un request y verlo aparecer en Request abierta.

### [x] Fase 3: MCP que ejecuta, con permisos

**Objetivo.** Con `--allow-execute`, el agente envía un item o corre una colección y lee tests;
cada flag abre solo lo suyo.

```check
file apps/cli/src/mcp/execute-tools.ts
tested apps/cli/src/mcp/execute-tools.ts
matches apps/cli/src /allow-execute/
matches apps/cli/src /allow-secrets-env/
matches apps/cli/src /allow-scripts/
```

**Cambios.**

- `runner`: el evento `finished` lleva la respuesta y los scripts saltados (`RequestAnswer`),
  redactados con todas las grafías de eco (`redactAnswer`).
- `apps/cli/src/mcp/execute-tools.ts`: `send_request` (estado, headers, body cortado por
  `answer-view.ts`, tests) y `run_collection` (pasos sin body, tags, bail), sobre las piezas de
  `mandor run`. Solo items que existen; Realtime y una carpeta en `send_request` se rechazan. La
  cancelación de la llamada corta el envío.
- Flags: sin `--allow-execute` no aparecen; `--allow-secrets-env` resuelve `MANDOR_VAR_*`;
  `--allow-scripts` corre scripts, y sin él el resultado lista los saltados. Las dos últimas sin
  la primera, error de uso. Las instrucciones del servidor explican enviar solo si está permitido.
- Tests: listado con y sin cada flag; centinela de secreto en header, URL y body devuelto por el
  servidor, por `MANDOR_VAR_*` y por `variables`; script que no corre sin su flag.

**No hacer.** Skill.

**Cierre.** `npm run ci:test -- apps/cli/tests/mcp`, luego `npm run ci:check -- apps/cli`. Con
Claude Code: registrar, ejecutar y leer el resultado de un test.

### [x] Fase 4: Skill y versión con MCP

**Objetivo.** Quien usa Mandor instala la skill desde skills.sh con `npx skills add
joalvm/mandor`, que solo le ofrece `mandor`, y la nueva versión de `@usemandor/cli` trae MCP, import y
el aviso de la skill en su ayuda.

```check
file apps/cli/skill/mandor/SKILL.md
file skills.sh.json
contains skills.sh.json "./apps/cli/skill"
contains skills/testing/SKILL.md "internal: true"
contains apps/cli/src/cli/usage.ts "npx skills add joalvm/mandor"
contains README.md "claude mcp add mandor"
```

**Cambios.**

- `SKILL.md` en inglés, corto: la CLI y cada tool del MCP (un test exige que nombre todas las que
  el servidor ofrece), el ciclo registrar → ejecutar → leer tests, `expectedHash`, CI, qué abre
  cada flag, qué nunca pedir. Formato estándar de skill: frontmatter `name` y `description`,
  cuerpo que cabe en una lectura.
- `skills.sh.json` (`paths: ["./apps/cli/skill"]`) y `metadata.internal: true` en cada skill de
  `skills/`. Un test de `tools/tests` recorre el repo como la CLI de skills y exige que `mandor`
  sea la única visible, servida desde esa carpeta.
- `mandor --help` y `mandor mcp --help` terminan con `npx skills add joalvm/mandor`. La CLI no
  instala nada.
- README (es y en) y el de la CLI: «Usar con agentes»: `claude mcp add`, flags y
  `npx skills add`.

**No hacer.** MCP remoto.

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node/skill tools/tests/published-skills.test.mjs`,
luego `npm run ci:check -- apps/cli skills tools/tests` y el gate de integración (`npm run ci:local`).
Tras el merge: en una carpeta limpia, `npx skills add joalvm/mandor --list` ofrece solo `mandor`;
la primera instalación la lista en skills.sh. `release` con `app=cli` y una sesión de agente que la
use para registrar y probar un request.

## Deudas

Ninguna todavía.
