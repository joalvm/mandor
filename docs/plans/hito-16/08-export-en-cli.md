# Plan 08 — `mandor export` saca del workspace el contrato o la colección que un pipeline necesita, a medida

## Contexto

Quien probó Mandor en un equipo pregunta dos cosas, y ninguna se puede hacer hoy sin abrir la app:

- «¿Cómo mantengo mi contrato en una ruta que todo el mundo consume?» El OpenAPI o el AsyncAPI
  que otros equipos leen tiene que salir del workspace en cada cambio, y el pipeline tiene que
  fallar si alguien cambió el workspace y no regeneró el archivo.
- «¿Cómo le entrego a un tercero una colección documentada después de desplegar?» No el
  workspace entero: una carpeta, lo que lleva cierta etiqueta, con el título y la versión de la
  entrega, apuntando al servidor de producción y sin los scripts ni las notas internas.

Exportar existe solo en la ventana (`packages/host/src/export/export.handlers.ts`): lee el
workspace con `workspaceDataOf`, lo recorta a lo marcado en el diálogo y lo escribe ya sin
secretos (`redactedDocument`). La CLI (`apps/cli/src/cli/run-mandor.ts`) tiene `run`, `ls`,
`import`, `mcp`, `validate` y `schema`. No tiene `export`.

Dos cosas lo impiden: `workspaceDataOf` vive en `host`, que es de Electron y la CLI no puede
cargar, y no sabe recortar por etiqueta ni por carpeta, solo por colección.

## Decisiones base

- **El comando escribe lo mismo que la app.** Mismo lector, mismos codecs
  (`@mandor/interop-formats`), misma redacción de secretos. Ningún formato nuevo.
- **Se elige igual que en `mandor run`:** una dirección o `--id`, más `--tags` y
  `--exclude-tags`. Quien ya corre una carpeta en CI exporta esa misma carpeta con las mismas
  palabras. Una dirección que nombra un workspace exporta el workspace entero, con conexiones y
  entornos; una que nombra una colección, carpeta o request exporta eso, con el alcance
  `collection` de la app.
- **Las dos apps.** `export` lee workspaces de Request y de Realtime; cada uno ofrece los
  formatos que su app escribe (`APP_IMPORTS`, los que tienen `writes`).
- **Sin `--out`, el documento va a stdout** y los mensajes a stderr: se puede encadenar. Un
  formato que escribe varios archivos pide `--out` con una carpeta.
- **La entrega se personaliza con opciones, no con un archivo de configuración.** Portada
  (`--title`, `--doc-version`), servidores (`--env`, repetible) y partes que no salen
  (`--without`). Un pipeline ya es el lugar donde se guardan las opciones de un comando.
- **`--check` compara y no escribe.** Sale con 1 si lo que hay en `--out` no es lo que el
  workspace genera hoy. Exige que exportar dos veces dé los mismos bytes: se fija con un test por
  formato.
- **Un secreto no sale nunca**, con o sin `--without`: lo garantiza `redactedDocument`, como en
  la app.

## No entra aquí

- Un archivo de entregas con nombre (`--config`): se pidió opinión y no se eligió. Las opciones
  en el pipeline cubren el caso.
- Un documento legible (Markdown o HTML) para el tercero: es el tema de docs, con su propio plan.
- Parches u overlays sobre el documento generado, selectores por campo, dependencias transitivas
  entre requests.
- Comparar dos versiones de un contrato y clasificar cambios incompatibles: hay herramientas
  dedicadas (`oasdiff`) que leen el archivo que este comando deja.
- `mandor import --check`: ver [plan 07](07-importacion-sin-perdidas.md) §No entra aquí.
- Una herramienta de export en el MCP: nadie la pidió, y el agente ya puede llamar a la CLI.
- Publicar el archivo (subirlo, abrir un PR): lo hace el pipeline con lo que ya tiene.

## Librerías antes que código

| Pieza                 | Candidata                   | Decisión                                                           |
| --------------------- | --------------------------- | ------------------------------------------------------------------ |
| Escribir cada formato | `@mandor/interop-formats`   | Ya escribe OpenAPI, AsyncAPI, Postman, Insomnia, Bruno y el propio |
| Leer argumentos       | `parseArgs` de `node:util`  | Como los demás comandos                                            |
| Comparar con el disco | `Buffer.equals` del runtime | Sin dependencia                                                    |

El plan no añade dependencias externas. `apps/cli` gana `@mandor/graphql` en `devDependencies`
(va en el bundle) por una constante, `MAX_SCHEMA_BYTES`.

## Las dos apps

| Pieza                        | Dónde vive                                 | Quién la usa                    |
| ---------------------------- | ------------------------------------------ | ------------------------------- |
| Leer el workspace a exportar | `packages/store-fs/src/export/`            | Las dos apps (vía `host`) y CLI |
| Versión del documento        | `packages/interop-core`, `interop-formats` | CLI; las apps siguen en `1.0.0` |
| Comando, opciones y recorte  | `apps/cli/src/export/`                     | CLI                             |

La ventana de exportar de las apps no cambia.

## Criterios de entrada

`workspaceDataOf` pasa a `store-fs` porque gana un segundo consumidor real, la CLI, que no puede
cargar `host`. Lo demás nace en `apps/cli`, su único consumidor.

### [x] Fase 1: El lector del workspace sale de `host` y sabe recortar

**Objetivo.** La CLI puede leer un workspace como lo lee la app al exportar, y quedarse solo con
los items que cumplen una condición.

```check
file packages/store-fs/src/export/workspace-data-of.ts
tested packages/store-fs/src/export/workspace-data-of.ts
no-file packages/host/src/export/workspace-data-of.ts
exports @mandor/store-fs workspaceDataOf
contains packages/store-fs/src/export/workspace-data-of.ts "schemaBytes"
```

**Cambios.**

- `packages/host/src/export/workspace-data-of.ts` se mueve a
  `packages/store-fs/src/export/workspace-data-of.ts`. Sus imports de `@mandor/store-fs` pasan a
  rutas relativas. Deja de importar `@mandor/graphql` (`store-fs` no depende de él): el tope de
  un schema entra como opción.
- Firma nueva: `workspaceDataOf(root, workspaceId, options: WorkspaceDataAsk)`, con
  `type WorkspaceDataAsk = { schemaBytes: number; collection?: string | undefined; keep?:
((item: { path: string; tags: readonly string[] }) => boolean) | undefined }`.
    - `collection` hace lo de hoy (`nodesOf`).
    - `keep`, cuando viene, se pregunta por cada item en `levelOf`, con la ruta del nodo y las
      etiquetas del item leído. El item que contesta `false` no sale. Una carpeta que queda sin
      items ni subcarpetas no sale; una colección que queda vacía tampoco. Los niveles que quedan
      conservan lo que declaran (auth, variables, scripts): el item que sale sigue heredando lo
      mismo.
    - Sin `keep`, el resultado es idéntico al de hoy, carpetas vacías incluidas.
- `packages/store-fs/src/index.ts` exporta `workspaceDataOf` y `WorkspaceDataAsk`.
- `packages/host/src/export/export.handlers.ts`: importa de `@mandor/store-fs` y llama con
  `{ schemaBytes: MAX_SCHEMA_BYTES, collection }` en sus dos usos (líneas 74 y 100).
- Los cinco tests `packages/host/tests/export/workspace-data-of*.test.ts` se mueven a
  `packages/store-fs/tests/export/`, con la firma nueva y sin perder un caso. Archivo nuevo
  `workspace-data-of-keep.test.ts`: por ruta, por etiqueta, carpeta que se vacía, colección que
  se vacía, y un item anidado que queda con la auth de su carpeta.

**No hacer.** No cambiar `selectWorkspaceData` ni el diálogo de exportar. No dar a `schemaBytes`
un valor por defecto: `store-fs` no conoce el tope de GraphQL.

**Cierre.** `npm run ci:test -- packages/store-fs/tests/export packages/host/tests/export` y
`npm run ci:check -- packages/store-fs/src/export packages/host/src/export`.

### [x] Fase 2: `mandor export` escribe un documento desde una dirección

**Objetivo.** `mandor export "Payments/Orders" --format openapi --out openapi.yaml` deja el
archivo, y sin `--out` lo imprime.

```check
file apps/cli/src/export/export-command.ts
tested apps/cli/src/export/export-command.ts
tested apps/cli/src/export/export-options.ts
tested apps/cli/src/export/export-files.ts
tested apps/cli/src/export/write-export.ts
tested apps/cli/src/address/asked-address.ts
contains apps/cli/src/cli/run-mandor.ts "exportCommand"
contains apps/cli/src/export/export-usage.ts "EXPORT_USAGE"
exports @mandor/runner keptBy
```

**Cambios.**

- `packages/runner/src/collection/run-targets.ts`: `keptBy` (línea 50) se exporta, y
  `packages/runner/src/index.ts` exporta `keptBy` y `underTarget`.
- `apps/cli/src/address/asked-address.ts` (nuevo): `askedAddress({ address, id }, verb: string):
Address`, que es el `addressOf` de `apps/cli/src/run/run-target.ts:11–25` con el verbo en sus
  dos mensajes («Name what to run once…» queda igual con `verb = 'run'`). `run-target.ts` lo usa
  y pierde su copia.
- `apps/cli/src/export/export-options.ts` (nuevo), con `parseArgs` como `import-options.ts`.
  Opciones: `format` (texto, obligatoria), `id`, `tags` y `exclude-tags` (listas con comas, con
  el `commaListOf` de `run-options.ts`), `out`, `repo` (repetible), `origin`, `help`. Un
  posicional como mucho: la dirección. Sin `--format`, error de uso que nombra los formatos.
- `apps/cli/src/export/export-files.ts` (nuevo): `exportFiles(target: OneTarget, options):
Promise<ExportFile[]>`, con `type ExportFile = { path: string; text: string }`.
    1. El formato: de `APP_IMPORTS[app].formats`, el de `id === options.format` con
       `writes.length > 0`. Si no está, `UsageError` con los ids que esa app escribe.
    2. `const codec = await format.load()`.
    3. `workspaceDataOf(repo.root, workspace.id, { schemaBytes: MAX_SCHEMA_BYTES, collection,
keep })`. Con `target.path === null`: sin `collection`. Con ruta: `collection` es lo que
       hay antes del primer `/` de la ruta (lo que `nodesOf` compara con `node.path`). `keep` es
       `(item) => (target.path === null || underTarget(item.path, target.path)) &&
keptBy(tagFilter, item.tags)`; sin ruta ni etiquetas no se pasa `keep`.
    4. `workspaceDataInScope(data, target.path === null ? 'workspace' : 'collection')`.
    5. `codec.documentsOf(cut).map(({ path, document }) => ({ path, text:
codec.textOf(redactedDocument(document)) }))`. Ningún documento: `UsageError` («Nothing to
       export: no request matches»).
- `apps/cli/src/export/write-export.ts` (nuevo): `writeExport(io, files, out)`.
    - `out` nulo o `-`: un solo archivo va a `io.out`; varios, `UsageError` («<formato> writes
      N files: name a folder with --out»).
    - `out` es una carpeta que existe, o hay varios archivos: cada uno en `join(out, file.path)`,
      creando carpetas.
    - Si no: `out` es el archivo.
    - Cada ruta escrita se dice en `io.err`, una línea por archivo.
- `apps/cli/src/export/export-command.ts` (nuevo): `exportCommand(io, args)`. `--help` imprime
  `EXPORT_USAGE`. Busca los repos de las dos apps (`knownRepos` con
  `apps: ['request', 'realtime']`, como `import-command.ts`), resuelve con
  `oneTarget(await addressTargets(found, address), address.text)`, llama a `exportFiles` y a
  `writeExport`, y sale con `EXIT_CODE.passed`.
- `apps/cli/src/cli/run-mandor.ts`: `export: exportCommand` en `COMMANDS`.
- `apps/cli/src/export/export-usage.ts` (nuevo): `EXPORT_USAGE` (forma, opciones, formatos por
  app, dos ejemplos), aparte porque `usage.ts` ya topa con el máximo de líneas; y la línea de
  `export` en `MAIN_USAGE`, en `usage.ts`.
- `apps/cli/package.json`: `@mandor/graphql` en `devDependencies`.
- `apps/cli/README.md`, sección «Commands»: `mandor export`.
- Tests en `apps/cli/tests/unit-node/export/`, uno por archivo nuevo, y
  `tests/unit-node/address/asked-address.test.ts`. Sobre un repo temporal real: OpenAPI de una
  carpeta; el archivo propio de un workspace entero de Realtime; filtro por etiqueta; formato que
  la app no escribe; dirección que no existe; stdout; carpeta; un secreto de entorno que no
  aparece en la salida. `run-mandor.test.ts` gana el comando.

**No hacer.** No tocar `selectWorkspaceData`. No añadir todavía opciones de personalización
(fase 3) ni `--check` (fase 4). No imprimir nada en stdout además del documento.

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node packages/runner/tests/collection` y, en
el host, `node apps/cli/dist/mandor.js export --help` tras el build de verify.

### [x] Fase 3: La entrega se ajusta: portada, servidores y partes que no salen

**Objetivo.** El mismo comando entrega a un tercero un documento con su título y versión, solo
con el servidor de producción y sin scripts ni notas.

```check
file apps/cli/src/export/tailor-data.ts
tested apps/cli/src/export/tailor-data.ts
contains apps/cli/src/export/export-options.ts "'doc-version'"
contains apps/cli/src/export/export-options.ts "without"
contains packages/interop-core/src/workspace/workspace-data.ts "version?: string"
absent packages/interop-formats/src/openapi/export/interop-to-document.ts "version: DOCUMENT_VERSION,"
```

**Cambios.**

- Opciones nuevas en `export-options.ts`:
    - `--title <texto>`: el título del documento.
    - `--doc-version <texto>`: su versión.
    - `--env <nombre>`, repetible: solo esos entornos salen (los que OpenAPI escribe como
      `servers`), por nombre o id, como resuelve `apps/cli/src/run/run-environment.ts`.
    - `--without <lista>`: partes que no salen, separadas por comas, de
      `scripts`, `examples`, `docs`, `environments`, `variables`. Una palabra fuera de la lista es
      error de uso, con la lista.
- Versión del documento: `WorkspaceData`
  (`packages/interop-core/src/workspace/workspace-data.ts`) gana `version?: string | undefined`;
  `workspace-to-interop.ts` la pasa al modelo intermedio, que gana el mismo campo opcional; los
  dos `interop-to-document.ts` (OpenAPI línea 28 y AsyncAPI línea 26) escriben
  `version: ir.version ?? DOCUMENT_VERSION`. `--doc-version` con un formato que no tiene dónde
  ponerla (los demás) es error de uso: no se acepta una opción que no hace nada.
- `apps/cli/src/export/tailor-data.ts` (nuevo): `tailorData(data: WorkspaceData, asked):
WorkspaceData`, puro.
    - `title` y `version` sustituyen `name` y `version`.
    - `envs`: filtra `environments` (y `serverEnvironments`, si viene). Un nombre que no existe:
      `UsageError` con los que hay.
    - `without`: una tabla `Record<Part, (data: WorkspaceData) => WorkspaceData>`.
      `scripts` quita los scripts de cada nivel (`settings`) y de cada item; `examples`, el campo
      `examples` de cada item; `docs` deja `docs: []`; `environments` deja `environments: []` y
      sin `serverEnvironments`; `variables` deja `globals: []` y quita las variables de cada
      nivel. Las partes se aplican en el orden de la lista `PARTS`, no en el escrito.
    - `--env` junto a `--without environments`: error de uso.
- `export-files.ts`: aplica `tailorData` entre el paso 4 y el 5.
- `EXPORT_USAGE` y README: las cuatro opciones, y la frase de que un secreto no sale con ninguna.
- Tests: `tailor-data.test.ts` (cada parte sola y juntas, en un árbol de tres niveles; entorno
  desconocido; título y versión) y, en `export-files.test.ts`, el OpenAPI resultante: `info.title`,
  `info.version`, un solo `servers`, ninguna extensión de script.
  `packages/interop-formats/tests/openapi/export/` y `asyncapi/export/`: con versión y sin ella.

**No hacer.** No añadir estas opciones al diálogo de exportar de las apps. No inventar partes que
nadie pidió (auth, headers). No hacer de `--without` una lista de rutas.

**Cierre.** `npm run ci:test -- apps/cli/tests/unit-node/export packages/interop-formats/tests/openapi/export packages/interop-formats/tests/asyncapi/export packages/interop-core/tests/workspace`.

### [ ] Fase 4: `--check` falla en CI si el contrato quedó atrás, y el README trae las dos recetas

**Objetivo.** Un pipeline falla cuando el archivo publicado ya no es lo que el workspace genera,
y el README enseña los dos usos completos.

```check
file apps/cli/src/export/check-export.ts
tested apps/cli/src/export/check-export.ts
contains apps/cli/src/export/export-options.ts "check: {"
file apps/cli/tests/unit-node/export/export-deterministic.test.ts
contains apps/cli/README.md "## Keeping a contract in step"
contains apps/cli/README.md "## Handing a collection to someone else"
```

**Cambios.**

- `export-options.ts`: `--check` (booleano). Sin `--out`, o con `--out -`, es error de uso: no
  hay nada con qué comparar.
- `apps/cli/src/export/check-export.ts` (nuevo): `checkExport(io, files, out): Promise<number>`.
  Resuelve las rutas con la misma regla de `write-export.ts` (función compartida `targetsOf`,
  exportada desde ahí), lee cada una y compara bytes (`Buffer.equals`, tras `Buffer.from(text,
'utf8')`). Un archivo que falta o difiere se nombra en `io.err`
  («<ruta> is not what the workspace exports now»). Devuelve `EXIT_CODE.failed` si hay alguno y
  `EXIT_CODE.passed` si no. No escribe.
- `export-command.ts`: con `--check` llama a `checkExport` en lugar de `writeExport`.
- `apps/cli/tests/unit-node/export/export-deterministic.test.ts`: por cada formato con `writes`
  de cada app, exportar dos veces el mismo workspace da los mismos bytes. Hoy ningún codec escribe
  fecha ni id aleatorio; si uno falla aquí, se arregla el codec (el valor sale del contenido), no
  el test.
- `check-export.test.ts`: igual → 0; un byte distinto → 1 y nombra el archivo; falta → 1; varios
  archivos en carpeta; nada se escribe (el `mtime` no cambia).
- `apps/cli/src/cli/usage.ts`: `--check` en `EXPORT_USAGE` y, en los códigos de salida, el 1 de
  un export que quedó atrás.
- `apps/cli/README.md`, dos secciones tras «In GitHub Actions», cada una con un workflow completo
  y corto:
    - **Keeping a contract in step**: en el PR, `mandor export "Payments" --format openapi --out
contracts/payments.yaml --check`; en la rama principal, el mismo comando sin `--check` y el
      paso que publica `contracts/`.
    - **Handing a collection to someone else**: tras el despliegue, `mandor export
"Payments/Public" --tags partner --format openapi --title "Payments API" --doc-version
"$VERSION" --env Production --without scripts,docs --out dist/payments.yaml` y
      `actions/upload-artifact`. Una frase nombra `--format postman` como alternativa, sin
      `--doc-version`.
- `docs/specs/mandor.md`, sección de la CLI: el comando, sus opciones y la garantía de salida
  estable. `docs/specs/pendiente.md` §5: sale la falta de export en CLI, si estaba, y entra
  `mandor import --check` con su motivo.

**No hacer.** No hacer que `--check` escriba «para arreglarlo». No normalizar espacios ni orden
al comparar: bytes.

**Cierre.** `npm run ci:verify` y, sobre el build, las dos recetas del README corridas a mano
contra un workspace de ejemplo: la primera sale 0, y sale 1 tras editar un request.

## Deudas

Ninguna todavía.
