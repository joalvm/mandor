# Plan 09 — El formato tiene JSON Schema, casos de conformidad y `mandor validate`

## Contexto

Con el plan 08 el lector de Mandor ya es estricto, pero el contrato solo existe como código zod
dentro de la app. Quien escribe un `.mandor.yaml` a mano, con un script o con un agente no
tiene:

- un JSON Schema que su editor o su pipeline puedan usar;
- un conjunto de archivos válidos e inválidos que diga qué acepta el formato;
- un comando que conteste «este archivo está bien» sin abrir la app ni importar nada.

`apps/cli/src/cli/run-mandor.ts` registra `run`, `ls`, `import` y `mcp`. Importar es la única
forma de saber si un archivo es válido, y escribe en disco.

## Decisiones base

- **El JSON Schema se genera del esquema zod, nunca a mano.** `z.toJSONSchema` de zod 4, vista
  de entrada (`io: 'input'`), Draft 7 (`target: 'draft-7'`): es lo que leen los editores y los
  validadores más extendidos. Un solo documento, sin referencias a otros archivos.
- **El archivo generado se versiona y un test lo mantiene al día.** Se regenera con un comando;
  si quedó atrás, verify falla.
- **Un validador ajeno tiene que estar de acuerdo.** Cada caso del corpus se comprueba con el
  lector de Mandor y con Ajv sobre el JSON Schema generado: mismo veredicto, o el test falla.
  Sin eso, el schema publicado podría aceptar lo que la app rechaza.
- **`mandor validate` no hace nada más que leer.** Sin red, sin scripts, sin leer secretos, sin
  escribir. Código 0 si es válido, 1 si no, 2 si el comando está mal escrito, 130 si se
  cancela.
- **Claves desconocidas: aviso; con `--strict`, error.** Coincide con el lector (plan 08), que
  las ignora.
- **`mandor schema` sin opciones de formato ni de versión.** Hay un formato y una versión que
  se escribe. Las opciones entran el día que haya dos.
- **Revisión pública del contrato: `2.0.0`.** Tres números distintos, que no se mezclan:
  `formatVersion` (entero dentro del archivo, hoy 2: sube solo cuando un lector anterior ya no
  puede leer), revisión del contrato publicado (semver: parche = descripciones y ejemplos,
  menor = claves opcionales nuevas, mayor = sube `formatVersion`) y versión de cada app.
- **`$id` del schema**:
  `https://joalvm.github.io/mandor/schemas/workspace/2.0.0/workspace.schema.json`, la URL donde
  el plan 10 lo publica.

## No entra aquí

- Publicar el schema en la web y congelar revisiones: plan 10.
- Validar otros formatos (Postman, OpenAPI…): sus dueños publican sus schemas.
- Una herramienta MCP de validación: el MCP no escribe archivos de intercambio.
- Arreglar el archivo (`--fix`).

## Librerías antes que código

| Pieza                   | Candidata                                       | Decisión                                                                                                    |
| ----------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Generar JSON Schema     | `z.toJSONSchema` de zod 4.6.7 (instalado)       | Se usa. `zod-to-json-schema` no: zod 4 lo trae                                                              |
| Validador independiente | `ajv` 8.20.0, MIT, publicado 2026-04-24         | Entra como `devDependency` de `@mandor/interop-formats`, solo en tests. Ya está en el árbol como transitiva |
| Validador propio        | `@mandor/validate`                              | No para esta prueba: tiene que ser uno que no escribimos nosotros                                           |
| Archivo generado al día | `toMatchFileSnapshot` de vitest 4 (instalado)   | Se usa: compara en verify y reescribe con `-u`                                                              |
| Leer opciones de la CLI | lo que ya usa `apps/cli/src/run/run-options.ts` | Se usa el mismo camino                                                                                      |

Dependencia nueva: `ajv` 8.20.0 exacta, en `devDependencies`. No llega a ningún instalador ni
al paquete de la CLI.

## Las dos apps

| Pieza                              | Dónde vive                                     | Quién la usa                                     |
| ---------------------------------- | ---------------------------------------------- | ------------------------------------------------ |
| `workspaceJsonSchema`              | `packages/schema`                              | CLI; el plan 10 lo publica                       |
| Contrato versionado y corpus       | `packages/interop-formats/contract/workspace/` | Tests; el plan 10 lo publica                     |
| `mandor validate`, `mandor schema` | `apps/cli`                                     | Archivos de las dos apps (`app: sync` y `async`) |

## Criterios de entrada

- `ajv`: lo pide la prueba de acuerdo entre validadores (fase 2). Sin un validador ajeno, esa
  prueba no demuestra nada.
- Carpeta `contract/`: la piden dos consumidores, los tests de este plan y la publicación del
  plan 10.

### [x] Fase 1: El JSON Schema sale del esquema zod y queda versionado

**Objetivo.** Existe `workspace.schema.json`, generado, con `$id` y `$schema`, y un test falla
si no coincide con lo que el código genera.

```check
file packages/schema/src/bundle/workspace-json-schema.ts
tested packages/schema/src/bundle/workspace-json-schema.ts
exports @mandor/schema workspaceJsonSchema
file packages/interop-formats/contract/workspace/2.0.0/workspace.schema.json
file packages/interop-formats/tests/mandor/contract/written-contract.test.ts
contains package.json ""contract""
contains .prettierignore "packages/interop-formats/contract/"
```

**Cambios.**

- `packages/schema/src/bundle/bundle-format.ts`: `WORKSPACE_CONTRACT_REVISION = '2.0.0'` y
  `WORKSPACE_SCHEMA_ID` (la URL de las decisiones base, construida con la revisión).
- `packages/schema/src/bundle/workspace-json-schema.ts` (nuevo, puro):
  `workspaceJsonSchema(): Record<string, unknown>` =
  `z.toJSONSchema(workspaceDocumentSchema, { io: 'input', target: 'draft-7' })` más `$id`,
  `title` y `description`. Las carpetas recursivas salen como `definitions` con `$ref`
  internos. `workspaceJsonSchemaText()`: `JSON.stringify(schema, null, 4)` más salto de línea
  final, con las claves en el orden que da zod (estable entre corridas).
- Antes de escribir: leer en `node_modules/zod` la documentación de `toJSONSchema` de la
  versión instalada (opciones `io`, `target`, `cycles`, `reused`, `unrepresentable`). Nada de
  `unrepresentable: 'any'`: si algo no se puede representar, se arregla en
  `workspaceDocumentSchema`.
- `packages/schema/src/index.ts`: exportar las dos funciones y las dos constantes.
- `packages/schema/tests/bundle/workspace-json-schema.test.ts` (nuevo): tiene `$schema` de
  Draft 7 y el `$id`; no contiene `$ref` a otro archivo (todos empiezan por `#`); dos llamadas
  dan el mismo texto; `formatVersion` es `const: 2`; cada rama de `app` lista solo sus tipos de
  item.
- `packages/interop-formats/tests/mandor/contract/written-contract.test.ts` (nuevo):
  `await expect(workspaceJsonSchemaText()).toMatchFileSnapshot(<ruta del archivo versionado>)`.
- `package.json` raíz: script `contract` =
  `vitest run --project=node-core packages/interop-formats/tests/mandor/contract/written-contract.test.ts -u`.
  Corre en el host: escribe un archivo del repo, como `npm run i18n`. En verify no hace falta
  paso nuevo: el test compara dentro de la corrida de tests (vitest no escribe snapshots con
  `CI`).
- `.prettierignore`: `packages/interop-formats/contract/` con su motivo encima («Written by the
  generator and published byte for byte: its hashes are public»).
- `npm run contract` y se versiona `packages/interop-formats/contract/workspace/2.0.0/workspace.schema.json`.

**No hacer.** Editar el JSON a mano. Partirlo en varios archivos.

**Cierre.** `npm run contract` (host), luego
`npm run ci:test -- packages/schema/tests/bundle packages/interop-formats/tests/mandor/contract`
y `npm run ci:check -- packages/schema packages/interop-formats`.

### [ ] Fase 2: Un corpus de casos dice qué acepta el formato, y Ajv está de acuerdo

**Objetivo.** Hay archivos válidos, inválidos e históricos con su veredicto esperado; el lector
de Mandor y Ajv dan ese mismo veredicto para todos.

```check
file packages/interop-formats/contract/workspace/2.0.0/conformance/cases.json
file packages/interop-formats/contract/workspace/2.0.0/examples/request.mandor.yaml
file packages/interop-formats/contract/workspace/2.0.0/examples/realtime.mandor.yaml
file packages/interop-formats/tests/mandor/contract/conformance.test.ts
contains packages/interop-formats/package.json "\"ajv\": \"8.20.0\""
```

**Cambios.**

- `packages/interop-formats/package.json`: `ajv` 8.20.0 en `devDependencies`. Un solo cambio de
  manifiesto en el plan: reinstala la imagen una vez.
- `contract/workspace/2.0.0/examples/`: `request.mandor.yaml` y `realtime.mandor.yaml`,
  escritos por el exportador a partir de las muestras completas del plan 06 (un test los
  mantiene al día con `toMatchFileSnapshot`, regenerados por `npm run contract`: se añade su
  ruta al script). Son el ejemplo que un tercero copia.
- `contract/workspace/2.0.0/conformance/`:
    - `valid/`: mínimo por app (solo lo obligatorio), completo por app (copia de `examples/`),
      con claves desconocidas, con comentarios YAML, con anclas y alias.
    - `invalid/`: sin `mandor`; `formatVersion` 3, `"2"`, 1.5; `app` desconocida; `kind`
      desconocido; `kind` de la otra app; `body` con tipo equivocado; carpeta anidada con item
      inválido; `collections` que no es lista; YAML que no se lee; documento vacío.
    - `cases.json`: lista `{ file, valid, problemAt? }`. `problemAt` es la ruta del primer
      problema esperado en los inválidos.
- `packages/interop-formats/tests/mandor/contract/conformance.test.ts` (nuevo): por cada caso,
    - `parseMandorDocument` acepta o rechaza según `valid`, y el primer problema está en
      `problemAt`;
    - Ajv (`new Ajv({ strict: true, allErrors: false })`, Draft 7) con el JSON Schema
      versionado acepta o rechaza igual. Los casos que no son YAML legible se saltan para Ajv
      con su motivo en la tabla del test (`// skip-policy:` no hace falta: es una rama de
      datos, no un test saltado).
    - todo archivo de `valid/` e `invalid/` aparece en `cases.json` y al revés.
- Los fixtures de versión 1 (`tests/mandor/fixtures/`) no entran en el corpus de la 2: el test
  de lectura histórica del plan 08 ya los cubre.

**No hacer.** Usar `@mandor/validate` en lugar de Ajv. Dar por bueno un desacuerdo con una
excepción: se arregla el esquema zod.

**Cierre.** `npm run contract` (host), `npm run ci:test -- packages/interop-formats/tests/mandor/contract`
y `npm run ci:check -- packages/interop-formats`. Luego `npm audit` en cero.

### [ ] Fase 3: `mandor validate` contesta si un archivo cumple el formato

**Objetivo.** `mandor validate archivo.mandor.yaml` lista los problemas con línea y columna y
sale con 0 o 1, sin tocar red, disco ni secretos.

```check
file apps/cli/src/validate/validate-command.ts
tested apps/cli/src/validate/validate-command.ts
file apps/cli/src/validate/unknown-keys.ts
tested apps/cli/src/validate/unknown-keys.ts
contains apps/cli/src/cli/run-mandor.ts "'validate'"
contains apps/cli/src/cli/usage.ts "mandor validate"
```

**Cambios.**

- `apps/cli/src/validate/validate-command.ts` (nuevo): `validateCommand`, con la forma de
  `Command` de `run-mandor.ts`. Uso: `mandor validate <archivo> [--strict] [--json]`.
    - Lee el archivo (tope de tamaño: el del import). Sin argumento, o con más de uno, error de
      uso (2).
    - `parseMandorDocument`. Si lanza `MandorParseError`, sus `located` (plan 08) son los
      errores. Archivo de la versión 1: válido, con el aviso «format 1: read, never written».
    - Claves desconocidas: `unknownKeys` (abajo), como avisos; con `--strict`, como errores.
    - Salida de terminal: una línea por problema, `archivo:línea:columna  ruta  mensaje`, y un
      resumen. Con `--json`, a stdout:
      `{ reportVersion: 1, valid, formatVersion, app, problems: [{ severity, path, message, line, column }] }`.
    - Código: 0 sin errores, 1 con errores, 130 si llega la señal de cancelar.
- `apps/cli/src/validate/unknown-keys.ts` (nuevo, puro): `unknownKeys(input, parsed): string[]`.
  Recorre a la par el valor leído del YAML y el resultado del esquema: una clave de objeto que
  está en la entrada y no en el resultado es desconocida (zod la quitó). Listas por índice. El
  `body` de un item se recorre igual. Devuelve rutas; la posición la da `mandorProblems`.
- `apps/cli/src/cli/run-mandor.ts`: `['validate', validateCommand]`.
- `apps/cli/src/cli/usage.ts`: línea en la ayuda general y ayuda propia.
- Tests en `apps/cli/tests/unit-node/validate/`: cada caso de `cases.json` da el código
  esperado; clave desconocida → 0 con aviso, 1 con `--strict`; `--json` cumple su forma; el
  comando no abre red (el fixture falla si recibe una conexión) ni escribe (carpeta temporal
  sin cambios); archivo que no existe → 2 con el mensaje de uso.

**No hacer.** Validar entornos contra un servidor. Leer `.mandor/`. Importar.

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node/validate apps/cli/tests/unit-node/cli`
y `npm run ci:check -- apps/cli`.

### [ ] Fase 4: `mandor schema` entrega el contrato, y las guías lo explican

**Objetivo.** `mandor schema` imprime el JSON Schema de la versión que esa CLI escribe; la
guía, la skill y la spec dicen cómo validar un archivo.

```check
file apps/cli/src/validate/schema-command.ts
tested apps/cli/src/validate/schema-command.ts
contains apps/cli/src/cli/run-mandor.ts "'schema'"
contains site/pages/en/cli-guide.html "mandor validate"
contains site/pages/es/cli-guide.html "mandor validate"
contains apps/cli/skill/mandor/SKILL.md "mandor validate"
contains docs/specs/mandor.md "mandor validate"
```

**Cambios.**

- `apps/cli/src/validate/schema-command.ts` (nuevo): `mandor schema [--out <archivo>]` escribe
  `workspaceJsonSchemaText()` en stdout o en el archivo. Cualquier otro argumento, error de uso.
- Test: la salida es byte a byte el archivo versionado de la fase 1.
- `tools/cli/smoke-cli.mjs`: el humo del paquete corre `mandor validate` sobre
  `examples/request.mandor.yaml` y espera 0.
- `site/pages/{en,es}/cli-guide.html`: apartado «Validate a workspace file» / «Validar un
  archivo de workspace»: los dos comandos, los códigos de salida, `--strict`, `--json`, y cómo
  apuntar un editor al schema.
- `apps/cli/skill/mandor/SKILL.md`: un agente que escribe un `.mandor.yaml` lo valida con
  `mandor validate --json` antes de importarlo.
- `docs/specs/mandor.md` §CLI: los dos comandos y las tres numeraciones (formato, contrato,
  app).

**No hacer.** `--format`, `--version`. Publicar en la web (plan 10).

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node` y `npm run ci:verify`.

## Deudas

Ninguna todavía.
