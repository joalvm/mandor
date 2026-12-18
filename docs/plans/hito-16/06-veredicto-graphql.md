# Plan 06 — Una respuesta GraphQL da el mismo veredicto pese lo que pese

## Contexto

Un servidor GraphQL contesta un fallo con un 200 y un `errors` en el cuerpo. Mandor lo lee para
decirlo en Request y para fallar un `mandor run --strict`. Deja de leerlo cuando el cuerpo pasa de
1 MiB. Reproducido en la auditoría del producto (C4; tabla en el [README](README.md)).

- `packages/runner/src/request/body-limits.ts:4`: `SPILL_BYTES = 1_048_576`. Un cuerpo mayor se
  guarda en disco y la respuesta lo lleva como `stored`.
- `packages/runner/src/request/response-of.ts:110–119`: `graphqlErrorsOfBody` solo mira un cuerpo
  `inline`. Con uno guardado devuelve `undefined`, que es lo mismo que «sin errores».
- `packages/runner/src/collection/step-verdict.ts:50`: `graphql-errors` sale de
  `graphqlErrors?.count`. Sin el campo, el paso pasa.

Consecuencia: la misma respuesta con `errors` falla en CI con 1 048 575 bytes y pasa con
1 048 577. En Request, la insignia de errores (`apps/sync/src/renderer/response/ResponseSummary.tsx:35–78`)
desaparece igual.

## Decisiones base

- **Un cuerpo guardado se lee para buscar `errors`, hasta 16 MiB.** Es el mismo tope que ya rige
  para un schema (`MAX_SCHEMA_BYTES` de `@mandor/graphql`). `graphqlErrorsOf` hace un
  `JSON.parse` entero; por encima de 16 MiB ese coste en memoria no se paga.
- **Por encima del tope el estado es explícito: «no revisado».** No es «sin errores». Campo nuevo
  y opcional en la respuesta, `graphqlUninspected: true`.
- **En una corrida estricta, un paso sin tests y no revisado falla**, con su propio motivo,
  `graphql-unread`. Una corrida estricta promete que nada pasa sin comprobarse; un test del
  request sigue mandando, como hoy.
- **Un solo lugar decide.** La lectura vive en `runner`, que usan la CLI, el MCP y Request.

## No entra aquí

- Guardar el nombre de la operación enviada junto al veredicto: nadie lo consume.
- Un lector de JSON por streaming para pasar de 16 MiB: dependencia nueva para un caso que el
  estado «no revisado» ya dice con verdad.
- Los scripts sobre cuerpos guardados (`SCRIPT_LIMITS.payloadBytes`, 2 MiB): otro límite, con su
  propio motivo.
- GraphQL sobre WebSocket: [plan 04](04-conexion-de-realtime.md).

## Librerías antes que código

| Pieza              | Candidata                              | Decisión                              |
| ------------------ | -------------------------------------- | ------------------------------------- |
| Leer `errors`      | `graphqlErrorsOf` de `@mandor/graphql` | Ya existe y `runner` ya depende de él |
| JSON por streaming | `stream-json`                          | No entra: ver «No entra aquí»         |

El plan no añade dependencias.

## Las dos apps

| Pieza                       | Dónde vive                         | Quién la usa       |
| --------------------------- | ---------------------------------- | ------------------ |
| Lectura del cuerpo guardado | `packages/runner/src/request/`     | Request, CLI y MCP |
| Veredicto del paso          | `packages/runner/src/collection/`  | CLI y MCP          |
| Insignia de la respuesta    | `apps/sync/src/renderer/response/` | Request            |

Realtime no envía por HTTP: fila «Lado derecho» de la tabla de diferencias de
[`mandor.md`](../../specs/mandor.md).

## Criterios de entrada

Un archivo nuevo, `graphql-verdict.ts`, dentro de `runner`, con tres consumidores desde el primer
día. Ningún paquete ni dependencia nueva.

### [x] Fase 1: Un cuerpo guardado también se revisa

**Objetivo.** Una respuesta GraphQL de más de 1 MiB lleva sus `graphqlErrors`, o dice que no se
revisó.

```check
file packages/runner/src/request/graphql-verdict.ts
tested packages/runner/src/request/graphql-verdict.ts
contains packages/schema/src/response/http-response.ts "graphqlUninspected"
contains packages/runner/src/request/send-item.ts "graphqlVerdictOf("
```

**Cambios.**

- `packages/schema/src/response/http-response.ts:86–89`: junto a `graphqlErrors`,
  `graphqlUninspected: z.literal(true).optional()`, con su comentario: la respuesta se envió como
  GraphQL y su cuerpo pasa de lo que se lee para buscar errores.
- `packages/runner/src/request/graphql-verdict.ts` (nuevo):
    - `export const GRAPHQL_INSPECT_BYTES = 16 * 1_048_576`.
    - `export async function graphqlVerdictOf(root, body, sent)`, que devuelve
      `Pick<HttpResponse, 'graphqlErrors' | 'graphqlUninspected'>`.
    - `sent !== 'graphql'`, cuerpo nulo o que no es texto `utf8`: `{}`.
    - Cuerpo `inline`: `graphqlErrorsOf(body.text)`, como hoy.
    - Cuerpo guardado de hasta `GRAPHQL_INSPECT_BYTES`: lee el archivo con la misma función con
      que `response-scripts.ts:37–62` lee un cuerpo guardado (`storedText`, que se exporta desde
      ese archivo si aún no lo está) y aplica `graphqlErrorsOf`.
    - Cuerpo guardado mayor: `{ graphqlUninspected: true }`.
    - Un archivo que no se puede leer: `{ graphqlUninspected: true }`. No lanza: la respuesta
      llegó.
- `packages/runner/src/request/response-of.ts`: `httpResponseOf` deja de calcular
  `graphqlErrors` (se van `graphqlErrorsOfBody`, 106–119, y las líneas 140 y 153).
- `packages/runner/src/request/send-item.ts:105`: tras `httpResponseOf`, mezcla el resultado de
  `await graphqlVerdictOf(...)` con la raíz de cuerpos que el envío ya tiene (la que
  `response-scripts.ts` pasa a `storedText`).
- Tests, `packages/runner/tests/request/graphql-verdict.test.ts`, con disco temporal real: inline
  con errores; guardado de 1 MiB + 1 byte con errores (mismo `count` y mismos mensajes que el
  inline del mismo JSON); guardado sin errores; guardado mayor que el tope (se escribe un archivo
  ralo, sin generar 16 MiB de JSON); archivo ausente; envío que no es GraphQL. Los tests de
  `response-of` que afirmaban `graphqlErrors` pasan al archivo nuevo, sin perder ninguno.

**No hacer.** No cambiar `SPILL_BYTES`. No leer cuerpos que no se enviaron como GraphQL.

**Cierre.** `npm run ci:test -- packages/runner/tests/request packages/schema/tests` y
`npm run ci:check -- packages/runner/src/request packages/schema/src/response`.

### [x] Fase 2: Una corrida estricta no deja pasar lo que no pudo revisar

**Objetivo.** `mandor run --strict` falla un paso GraphQL sin tests cuya respuesta no se revisó, y
lo dice igual en terminal, JSON, JUnit y MCP.

```check
contains packages/runner/src/collection/step-verdict.ts "'graphql-unread'"
contains apps/cli/src/report/terminal-step.ts "'graphql-unread'"
contains apps/cli/src/mcp/execute-tools.ts "graphqlUninspected"
contains apps/cli/src/cli/usage.ts "too large to check"
```

**Cambios.**

- `packages/runner/src/collection/step-verdict.ts`: `STEP_FAILURES` gana `'graphql-unread'` al
  final. `StepVerdictInput` gana `graphqlUninspected: boolean`. `failureOf`: tras la regla de
  `graphql-errors`, un paso estricto, sin tests y no revisado contesta `'graphql-unread'`. Para
  no pasar de `complexity` 10, las dos reglas de GraphQL van a una función propia,
  `graphqlFailureOf`.
- `packages/runner/src/collection/run-request.ts:151`: pasa
  `graphqlUninspected: answer.ok && answer.value.graphqlUninspected === true`.
- `apps/cli/src/report/terminal-step.ts:51`: la tabla gana
  `'graphql-unread': () => 'GraphQL answer too large to check for errors, no test checked it'`.
  JUnit y JSON leen la misma tabla y el mismo `failure`: no cambian.
- `apps/cli/src/mcp/execute-tools.ts:48–52`: la respuesta del agente lleva `graphqlUninspected`
  cuando está.
- `apps/cli/src/cli/usage.ts` (el párrafo de `--strict`, líneas 48 y 100) y la sección «Exit
  codes» de `apps/cli/README.md`: una respuesta GraphQL «too large to check» también falla.
- Tests: `packages/runner/tests/collection/step-verdict.test.ts` (estricto sin tests → falla;
  estricto con un test que pasa → pasa; no estricto → pasa), el test de `run-request`, y los de
  `apps/cli/tests/unit-node/report/` (terminal, JSON y JUnit nombran el motivo nuevo).

**No hacer.** No fallar una corrida que no es estricta. No añadir un flag para subir el tope.

**Cierre.** `npm run ci:test -- packages/runner/tests/collection apps/cli/tests/unit-node/report apps/cli/tests/unit-node/mcp`.

### [x] Fase 3: Request lo dice junto a la respuesta

**Objetivo.** En Request, una respuesta GraphQL grande muestra sus errores como una pequeña, y la
que no se revisó lo dice.

```check
contains apps/sync/src/renderer/response/ResponseSummary.tsx "graphqlUninspected"
matches packages/i18n/src/lang/es /graphqlUninspected/
matches apps/sync/tests/unit-dom /graphqlUninspected/
```

**Cambios.**

- `apps/sync/src/renderer/response/ResponseSummary.tsx:35–78`: `GraphqlBadge` ya recibe los
  errores de un cuerpo guardado, sin cambio. Componente satélite nuevo, sin exportar y con retorno
  temprano, para `graphqlUninspected`: una insignia de tono neutro con el texto
  `graphqlUninspected` y un `Tooltip` con `graphqlUninspectedHelp`.
- Textos en inglés y español, en el archivo donde ya vive el texto de `GraphqlBadge`, y
  `npm run i18n`. `graphqlUninspected`: «Errors not checked» / «Errores sin revisar».
  `graphqlUninspectedHelp`: «The answer is over 16 MB: Mandor did not read it to look for
  errors.» / «La respuesta pasa de 16 MB: Mandor no la leyó para buscar errores.»
- El historial no cambia: `packages/schema/src/history/history-summary.ts` guarda la cuenta de
  errores, que ahora llega también para un cuerpo guardado.
- Tests: jsdom de `ResponseSummary` (errores con cuerpo guardado; insignia de no revisado; ninguna
  de las dos en un envío que no es GraphQL).
- `docs/specs/mandor.md`, donde describe el veredicto GraphQL: el tope de 16 MiB, el estado «no
  revisado» y el motivo `graphql-unread`.

**No hacer.** No añadir un botón para forzar la lectura. No usar el color de error para «no
revisado»: no es un error del servidor.

**Cierre.** `npm run ci:verify` y, con `npm run dev:sync`, un servidor local que contesta 2 MiB con
`errors`: la insignia de errores aparece.

## Deudas

Ninguna todavía.
