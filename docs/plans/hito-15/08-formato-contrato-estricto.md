# Plan 08 — El formato de workspace se lee con tipos estrictos

## Contexto

El archivo `.mandor.yaml` es el formato propio del intercambio. Su lector acepta casi
cualquier cosa:

- `packages/schema/src/bundle/workspace-bundle-schema.ts`: un item es
  `{ kind: slugSchema, name, tags, body: z.record(z.string(), z.unknown()) }`. Cualquier `kind`
  con forma de slug y cualquier `body` pasan. `formatVersion` es
  `z.number().int().positive()`. `importedScripts` es `z.unknown()`.
- `packages/interop-formats/src/mandor/document/parse-mandor-document.ts` comprueba el rango de
  versión a mano y valida con ese esquema. Los problemas salen como `ruta: mensaje`, sin línea.
- `packages/interop-formats/src/mandor/import/collection-resources.ts` pasa `itemKind` tal
  cual. No hay test que fije qué ocurre con un `kind` que la app no conoce, ni con un `body`
  de otro tipo.
- `packages/schema/src/format/format-version-error.ts:7` dice «Repo format … is newer than
  supported …»: habla del repo aunque el error sea de un archivo de intercambio, y el texto
  sale en la CLI.

Para que un tercero (o un agente) pueda escribir este archivo y saber si está bien, el lector
tiene que ser el contrato: lo que acepta es lo que el formato es.

## Decisiones base

- **Una vista de autoría estricta para la versión 2.** Por app (`sync`, `async`) y por tipo de
  item, con el esquema de cuerpo que ya valida cada tipo en disco. Lo que una app no abre, no
  entra en su archivo.
- **La versión es un literal.** `formatVersion: 2` para la vista estricta. La versión 1 se lee
  con el lector histórico de hoy, tal cual: no se endurece lo que ya está escrito ahí fuera.
- **Las claves desconocidas se ignoran al importar.** Dentro de una versión mayor el formato
  puede ganar claves opcionales; una app más vieja debe poder leer el archivo de una más
  nueva. Quien quiera saber de ellas usa `mandor validate` (plan 09). Tipos equivocados y
  tipos de item desconocidos sí son error.
- **Lo que no valida no toca el disco.** El import completo se rechaza antes de escribir.
- **El error dice dónde.** Ruta, línea y columna en el YAML, con el parser que ya se usa.
- **El escritor cumple su propio contrato.** Todo lo que Mandor exporta pasa la vista estricta;
  lo prueba un test sobre la muestra completa del plan 06.

## No entra aquí

- JSON Schema, `mandor validate`, corpus de conformidad: plan 09.
- Publicación del contrato: plan 10.
- Cambiar lo que el formato lleva. Este plan no añade ni quita campos.
- Endurecer los otros formatos (Postman, Bruno…): sus esquemas son de sus dueños.

## Librerías antes que código

| Pieza           | Candidata                                                                           | Decisión                                              |
| --------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Tipos estrictos | zod 4.6.7 (instalado)                                                               | Se usa: `z.discriminatedUnion` por `app` y por `kind` |
| Línea y columna | `yaml` 2.9.1 (instalado): `parseDocument`, `LineCounter`, `getIn(path, true).range` | Se usa                                                |

El plan no añade dependencias.

## Las dos apps

| Pieza                     | Dónde vive                             | Quién la usa                  |
| ------------------------- | -------------------------------------- | ----------------------------- |
| Vista de autoría estricta | `packages/schema/src/bundle/`          | Las dos apps, la CLI y el MCP |
| Lector con diagnóstico    | `packages/interop-formats/src/mandor/` | Las dos apps, la CLI y el MCP |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: La versión 2 tiene una vista estricta por app y por tipo de item

**Objetivo.** Un esquema dice, para cada app, qué tipos de item existen y qué forma tiene el
cuerpo de cada uno, a cualquier profundidad de carpetas.

```check
file packages/schema/src/bundle/workspace-document-schema.ts
tested packages/schema/src/bundle/workspace-document-schema.ts
exports @mandor/schema workspaceDocumentSchema
contains packages/schema/src/bundle/workspace-document-schema.ts "z.literal(BUNDLE_FORMAT)"
```

**Cambios.**

- `packages/schema/src/bundle/workspace-document-schema.ts` (nuevo):
  `workspaceDocumentSchema`, unión discriminada por `app`.
    - Cada rama fija `mandor: 'workspace'`, `formatVersion: z.literal(BUNDLE_FORMAT)` y `app`.
    - El item es una unión discriminada por `kind` con los tipos de esa app (las constantes
      `*_ITEM_KIND` de `packages/schema/src`: `REQUEST_ITEM_KIND` y `GRAPHQL_REQUEST_ITEM_KIND`
      en Request; `MESSAGE_ITEM_KIND` y `OPERATION_ITEM_KIND` en Realtime) y `body` con el esquema de cuerpo de cada tipo, el mismo que valida
      el item en disco.
    - Carpetas recursivas con esa unión (`z.lazy`, como `bundleFolderSchema`).
    - `connections` solo en la rama `async`.
    - `importedScripts` no existe en la versión 2: era de archivos anteriores a los scripts.
    - Los valores por defecto (`default([])`) se conservan: son parte de lo que el escritor
      puede omitir.
    - Sin `.transform` ni `.preprocess` en ningún nivel: este esquema comprueba la forma, no la
      cambia. Si el esquema de cuerpo de un tipo lleva una transformación (el del request la
      lleva: `packages/schema/src/request/sendable-item.ts`), aquí se usa su parte de entrada
      (los campos antes de `.transform`). Así el plan 09 puede escribirlo entero como JSON
      Schema.
- `packages/schema/src/index.ts`: exportar el esquema y su tipo de entrada
  (`WorkspaceDocumentInput`, `z.input`).
- `workspace-bundle-schema.ts` no cambia: queda como lector histórico (versión 1) y como forma
  interna.
- `packages/schema/tests/bundle/workspace-document-schema.test.ts` (nuevo): un documento
  válido por app; `kind` desconocido → error en la ruta del item; `kind` de la otra app →
  error; `body` de otro tipo → error con la ruta del campo; lo mismo tres carpetas adentro;
  `formatVersion` 1, 3, `"2"`, 2.5 → error; `connections` en `sync` → clave ignorada (no
  error); clave desconocida en cualquier nivel → ignorada.

**No hacer.** Cambiar esquemas de cuerpo existentes. `z.strictObject`: las claves desconocidas
se toleran (decisión base).

**Cierre.** `npm run ci:test -- packages/schema/tests/bundle` y
`npm run ci:check -- packages/schema`.

### [x] Fase 2: El lector usa la vista estricta, y lo inválido no llega al disco

**Objetivo.** Un archivo de versión 2 con un tipo de item desconocido o un cuerpo mal formado
se rechaza entero al leerlo; uno de versión 1 se sigue leyendo como hoy.

```check
contains packages/interop-formats/src/mandor/document/parse-mandor-document.ts "workspaceDocumentSchema"
file packages/interop-formats/tests/mandor/document/strict-document.test.ts
file packages/store-fs/tests/import/invalid-item-never-written.test.ts
```

**Cambios.**

- `parse-mandor-document.ts`: versión 2 → `workspaceDocumentSchema`; versión 1 →
  `workspaceBundleSchema`, como hoy. Tabla tipada versión → esquema, sin `if` en serie. La
  comprobación de «versión más nueva» se queda antes.
- `packages/interop-formats/tests/mandor/document/strict-document.test.ts` (nuevo): los casos
  de la fase 1 a través del lector (lanza `MandorParseError` con la ruta); los tres fixtures de
  `tests/mandor/fixtures/` se leen igual que antes; un fixture nuevo de versión 1 con
  `importedScripts` se lee.
- `packages/store-fs/tests/import/invalid-item-never-written.test.ts` (nuevo), sobre disco
  temporal: un plan de import cuyo item lleva un `kind` que la app no conoce, construido a
  mano saltándose el lector → `applyImportPlan` no escribe ese archivo y contesta el recurso
  con su motivo. Si hoy lo escribe, se arregla en
  `packages/store-fs/src/import/write-entry.ts` validando el item con el esquema de su tipo
  antes de escribir.

**No hacer.** Migrar los fixtures de versión 1 a 2. Convertir el import en todo o nada cuando
el archivo sí valida: sigue siendo parcial por diseño.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests/mandor packages/store-fs/tests/import`
y `npm run ci:check -- packages/interop-formats packages/store-fs`.

### [x] Fase 3: Cada problema dice su ruta, su línea y su columna

**Objetivo.** El error de lectura lleva una lista de problemas con posición en el archivo, y
habla de «archivo de workspace», no de «repo».

```check
file packages/interop-formats/src/mandor/document/mandor-problems.ts
tested packages/interop-formats/src/mandor/document/mandor-problems.ts
contains packages/interop-formats/src/mandor/document/mandor-parse-error.ts "MandorProblem"
absent packages/schema/src/format/format-version-error.ts "Repo format ${String(found)}"
```

**Cambios.**

- `packages/interop-formats/src/mandor/document/mandor-problems.ts` (nuevo, puro):
  `mandorProblems(text, issues): MandorProblem[]`, con
  `MandorProblem = { path: string; message: string; line: number; column: number }`. Abre el
  texto con `parseDocument` y un `LineCounter`; por cada problema de zod busca el nodo de su
  ruta (`getIn(path, true)`); si la ruta no existe (clave que falta), usa el nodo padre más
  cercano que sí exista. Línea y columna desde 1.
- `mandor-parse-error.ts`: `MandorParseError` gana `located: readonly MandorProblem[]`. El
  campo `problems: string[]` que hereda de `FormatInputError` se queda, con una línea legible
  por problema («line 12, column 5: collections.0.items.2.body.method: …»).
- `parse-mandor-document.ts`: construye el error con `mandorProblems`.
- `packages/schema/src/format/format-version-error.ts`: el constructor recibe qué es lo
  versionado (`'repo' | 'workspace-file'`) y el mensaje lo nombra: «Workspace file format 3 is
  newer than this version reads (2)». Los llamadores del repo pasan `'repo'` y su texto no
  cambia de sentido.
- Tests: `packages/interop-formats/tests/mandor/document/mandor-problems.test.ts` (posición
  exacta de un valor equivocado, de una clave que falta, dentro de una lista, en un bloque
  multilínea, con comentarios y con `\r\n`); `packages/schema/tests/format/` para el mensaje.

**No hacer.** Pintar rutas ni líneas en la interfaz de las apps: la ventana sigue mostrando el
texto por código (`format-newer`, y el de archivo inválido). Las posiciones son para la CLI
(plan 09).

**Cierre.** `npm run ci:test -- packages/interop-formats/tests/mandor packages/schema/tests/format packages/host/tests`
y `npm run ci:check -- packages/interop-formats packages/schema packages/host`.

### [ ] Fase 4: Todo lo que Mandor exporta cumple la vista estricta

**Objetivo.** Un test demuestra que el escritor no puede producir un archivo que el lector
estricto rechace, en las dos apps.

```check
file packages/interop-formats/tests/mandor/export/written-meets-contract.test.ts
contains docs/specs/mandor.md "workspaceDocumentSchema"
```

**Cambios.**

- `packages/interop-formats/tests/mandor/export/written-meets-contract.test.ts` (nuevo): para
  `mandorFormatFor('sync')` y `mandorFormatFor('async')`, lo que `documentsOf` escribe con la
  muestra completa del plan 06 (`tests/conformance/full-*-workspace.ts`), con la muestra
  mínima y con un workspace vacío, valida contra `workspaceDocumentSchema` sin problemas.
- Si algo no valida, el arreglo va en el escritor
  (`packages/interop-formats/src/mandor/export/`), no en el esquema.
- `docs/specs/mandor.md` §Disco o el apartado de intercambio: «El archivo de workspace versión
  2 se lee con `workspaceDocumentSchema`: tipos de item por app, cuerpo por tipo. Claves
  desconocidas se ignoran; tipos equivocados y tipos de item desconocidos rechazan el archivo.
  La versión 1 se lee con el lector anterior».

**No hacer.** Subir `BUNDLE_FORMAT`.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests/mandor` y `npm run ci:verify`.

## Deudas

Ninguna todavía.
