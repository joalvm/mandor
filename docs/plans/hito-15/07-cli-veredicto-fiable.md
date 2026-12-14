# Plan 07 — El veredicto de la CLI dice qué se comprobó y qué no

## Contexto

`mandor run` da por bueno todo request que no falló al enviarse y cuyos tests pasaron:

- `packages/runner/src/collection/run-request.ts:126`:
  `passed: error === null && tests.every((test) => test.passed)`. Sin tests, `every` de una
  lista vacía es verdadero: un 500 sin tests «pasa».
- Los errores de GraphQL que vienen en un 200 se leen
  (`packages/runner/src/request/response-of.ts`, `graphqlErrors`) y nadie los mira fuera de la
  ventana de Request.
- `--no-scripts` (`apps/cli/src/run/run-options.ts:71`, `skipScripts` en `run-command.ts:84`)
  apaga los scripts, y con ellos los tests: toda la colección «pasa», con código 0. Lo fija un
  test: `apps/cli/tests/unit-node/run/run-command.test.ts:82-86`.
- El paso (`packages/runner/src/collection/collection-run.ts:18-37`, esquema `.strict()`) no
  dice qué operación GraphQL corrió ni si se saltaron scripts.
- JUnit arma sus fallos desde `step.error` y `step.tests`
  (`apps/cli/src/report/junit-report.ts`, `stepSuite`), sin leer `step.passed`: un motivo de
  fallo nuevo no llegaría al XML. El JSON no
  lleva versión.

Un pipeline en verde hoy significa «nada explotó», no «se comprobó». Nadie lo dice.

## Decisiones base

Decidido por el dueño (2026-12-13): **avisar siempre, y `--strict` para quien lo pida.**

- **Por defecto no cambia qué pasa ni el código de salida.** Lo que hoy da 0 sigue dando 0: no
  se rompen los pipelines que existen.
- **El informe siempre dice cuántos requests no comprobó ningún test**, y si `--no-scripts`
  apagó los tests.
- **`--strict`: un request sin tests falla si su estado HTTP es 400 o más, o si la respuesta
  trae errores de GraphQL.** Con tests, mandan los tests, como hoy.
- **`--strict` con `--no-scripts` es un comando mal escrito** (código 2), antes de tocar la red:
  uno pide comprobar y el otro apaga lo que comprueba.
- **Un solo veredicto.** Lo calcula el runner; terminal, JSON, JUnit y MCP lo leen.
- **El JSON gana versión, y solo campos nuevos.** Quien ya lo lee no se rompe.

## No entra aquí

- Mensajes de error de GraphQL y de envíos cortados: plan 04.
- `mandor validate` y `mandor schema export`: plan 09.
- Correr Realtime desde la CLI y expectativas por item en el esquema:
  `docs/specs/pendiente.md`.
- `--dry-run` para `run`: lo cubre `mandor validate` (plan 09).

## Librerías antes que código

| Pieza     | Candidata              | Decisión                                                                           |
| --------- | ---------------------- | ---------------------------------------------------------------------------------- |
| Veredicto | ninguna                | Una función pura en `packages/runner`                                              |
| JUnit     | `junit-report-builder` | No. El escritor propio (`junit-report.ts`, `xml-text.ts`) ya existe y está probado |

El plan no añade dependencias.

## Las dos apps

| Pieza                 | Dónde vive        | Quién la usa                                                                                 |
| --------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| Veredicto del paso    | `packages/runner` | CLI y MCP. Solo Request: fila «CLI» de la tabla de diferencias (`run` no existe en Realtime) |
| `--strict` e informes | `apps/cli`        | CLI y MCP                                                                                    |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: El runner calcula un veredicto con su motivo

**Objetivo.** Cada paso dice si lo comprobó algún test, por qué falló si falló, y qué operación
GraphQL corrió; el total cuenta los no comprobados.

```check
file packages/runner/src/collection/step-verdict.ts
tested packages/runner/src/collection/step-verdict.ts
contains packages/runner/src/collection/collection-run.ts "unverified"
contains packages/runner/src/collection/collection-run.ts "operationName"
contains packages/runner/src/collection/run-request.ts "stepVerdict"
```

**Cambios.**

- `packages/runner/src/collection/step-verdict.ts` (nuevo, puro):
  `stepVerdict(input, strict): { verified: boolean; failure: StepFailure | null }`.
  `StepFailure = 'error' | 'tests' | 'status' | 'graphql-errors'`. Reglas, en este orden:
  error de envío o de script → `error`; algún test corrió y alguno falló → `tests`; ningún test
  corrió y `strict` y estado ≥ 400 → `status`; ningún test corrió y `strict` y
  `graphqlErrors` no vacío → `graphql-errors`; si no, `null`. `verified` = corrió al menos un
  test.
- `packages/runner/src/collection/collection-run.ts`: el paso gana `verified: boolean`,
  `failure` (la unión o `null`), `operationName` (opcional, solo GraphQL: el nombre enviado) y
  `scriptsSkipped: boolean`. `totals` gana `unverified`. `passed` del paso es
  `failure === null`.
- `packages/runner/src/collection/run-request.ts`: usa `stepVerdict`; rellena `operationName`
  con el nombre que `graphqlPayload` envió y `scriptsSkipped` con la opción.
- `packages/runner/src/collection/run-collection.ts`: recibe `strict` en sus opciones (por
  defecto `false`, con comentario: «lo cablea `apps/cli/src/run/run-command.ts` y
  `apps/cli/src/mcp/agent-run.ts`»); cuenta `unverified`. `stopOf` (`--bail`) sigue al
  `passed` nuevo.
- Tests: `packages/runner/tests/collection/step-verdict.test.ts` (matriz completa: con y sin
  tests × estado 200/404/500 × errores GraphQL × `strict` × error de envío) y
  `packages/runner/tests/collection/` con `startRunFixture`: colección con un 500 sin tests →
  por defecto pasa y `unverified` es 1; con `strict` falla con `status`; 200 con `errors` → con
  `strict` falla con `graphql-errors`; con tests que pasan sobre un 500 → pasa en los dos
  modos; `bail` con `strict` se detiene en el primero.

**No hacer.** Cambiar el valor por defecto. Tocar los informes (fase 3).

**Cierre.** `npm run ci:test -- packages/runner/tests/collection` y
`npm run ci:check -- packages/runner`.

### [x] Fase 2: `mandor run --strict`, y su choque con `--no-scripts`

**Objetivo.** La CLI acepta `--strict`, lo pasa al runner y rechaza la combinación con
`--no-scripts` antes de enviar nada.

```check
contains apps/cli/src/run/run-options.ts "strict: boolean"
contains apps/cli/src/cli/usage.ts "--strict"
matches apps/cli/tests/unit-node/run/run-options.test.ts /strict/
matches apps/cli/tests/unit-node/run/run-command.test.ts /--strict/
```

**Cambios.**

- `apps/cli/src/run/run-options.ts`: opción `--strict` (booleana; `strict: boolean` en `RunOptions`). Con `--no-scripts` a la vez,
  error de uso: «--strict checks requests no test verifies; --no-scripts turns the tests off.
  Use one.» Sale por el camino de `usage-error.ts` (código 2).
- `apps/cli/src/run/run-command.ts`: pasa `strict` a `runCollection`.
- `apps/cli/src/cli/usage.ts`: línea de ayuda de `--strict`, y en la de `--no-scripts`: «no
  test runs».
- Tests: `run-options.test.ts` (lectura y choque) y `run-command.test.ts` con
  `startCliFixture`: 500 sin tests → 0 por defecto, 1 con `--strict`; choque → 2 y el servidor
  no recibe ninguna petición; el caso de las líneas 82-86 (`--no-scripts` da 0) se queda.

**No hacer.** Variable de entorno para el modo estricto. Hacerlo el valor por defecto.

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node/run apps/cli/tests/unit-node/cli` y
`npm run ci:check -- apps/cli`.

### [ ] Fase 3: Terminal, JSON y JUnit cuentan lo mismo

**Objetivo.** Los tres informes dicen cuántos pasaron, cuántos fallaron y cuántos no comprobó
nadie, leyendo el veredicto del runner; el JSON lleva versión.

```check
contains apps/cli/src/report/terminal-summary.ts "unverified"
contains apps/cli/src/report/junit-report.ts "unverified"
contains apps/cli/src/report/json-report.ts "reportVersion"
contains apps/cli/src/report/junit-report.ts "step.failure"
matches apps/cli/tests/unit-node/report /unverified/
```

**Cambios.**

- `apps/cli/src/report/terminal-summary.ts`: el resumen añade «N not verified» cuando N > 0, y
  debajo, si hubo `--no-scripts`: «Scripts were skipped: no test ran.» Si hubo fallos por
  `--strict`, cada paso dice su motivo en `terminal-step.ts`: «HTTP 500, no test» o «GraphQL
  errors, no test».
- `apps/cli/src/report/terminal-step.ts`: un paso GraphQL muestra `operationName` junto al
  nombre del request; un paso no comprobado lleva una marca propia, distinta de la de pasado
  (texto, no solo color).
- `apps/cli/src/report/junit-report.ts`, `stepSuite`: el `testcase` del request lleva
  `problem('failure', step.failure, …)` cuando `step.failure` es `status` o `graphql-errors`
  (mensaje: «HTTP 500 and no test checked it» / «GraphQL errors and no test checked them»), y
  ese fallo entra en la cuenta `failures` de la suite. El caso `error` y los `testcase` de cada
  test no cambian. Un paso no comprobado y sin fallo lleva
  `<system-out>not verified: no test ran</system-out>`. El `testsuites` raíz lleva
  `<properties>` con `unverified` y `scriptsSkipped`.
- `apps/cli/src/report/json-report.ts`: el documento gana `reportVersion: 1` arriba; el resto
  sale del `CollectionRun` nuevo sin transformar.
- Tests en `apps/cli/tests/unit-node/report/`: cada informe con una corrida de cuatro pasos
  (pasado con tests, fallado por test, no comprobado, fallado por `strict`); el XML se lee con
  un parser y se cuentan `failure`; los números de terminal, JSON y JUnit coinciden.

**No hacer.** `<skipped>` para lo no comprobado: el request sí corrió. Quitar campos del JSON.

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node/report` y
`npm run ci:check -- apps/cli`. A mano: `mandor run` sobre una colección sin tests muestra «N
not verified».

### [ ] Fase 4: El MCP y la documentación dicen lo mismo que la terminal

**Objetivo.** `run_collection` y `send_request` devuelven el veredicto nuevo; la guía, la skill
y la spec explican qué significa pasar.

```check
contains apps/cli/src/mcp/agent-run.ts "strict"
matches apps/cli/tests/unit-node/mcp /unverified/
contains site/pages/en/cli-guide.html "--strict"
contains site/pages/es/cli-guide.html "--strict"
contains apps/cli/skill/mandor/SKILL.md "--strict"
contains docs/specs/mandor.md "--strict"
```

**Cambios.**

- `apps/cli/src/mcp/agent-run.ts` y `execute-tools.ts`: `run_collection` acepta `strict`
  (booleano, por defecto falso) y devuelve `unverified`, y por paso `verified`, `failure` y
  `operationName`. `send_request` devuelve `verified` y `graphqlErrors` si los hay. La
  descripción de cada herramienta dice en una frase qué significa `passed`.
- `site/pages/{en,es}/cli-guide.html`: apartado «What passing means» / «Qué significa pasar»:
  la regla, `--strict`, el aviso de no comprobados, el choque con `--no-scripts`, y la tabla de
  códigos de salida.
- `apps/cli/skill/mandor/SKILL.md`: lo mismo en corto, para agentes.
- `docs/specs/mandor.md` §CLI: códigos de salida («1: un request o un test falló; con
  `--strict`, también un request sin tests con estado ≥ 400 o con errores de GraphQL»),
  informes (`reportVersion`, `unverified`) y MCP.
- Tests en `apps/cli/tests/unit-node/mcp/`: `run_collection` con y sin `strict`.

**No hacer.** Cambiar nombres de herramientas del MCP.

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node` y `npm run ci:verify`.

## Deudas

Ninguna todavía.
