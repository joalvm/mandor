# Plan 01 — El esquema, el árbol de campos, la documentación y el editor GraphQL se escriben una vez

> Escrito el 2026-12-09 al abrir H13. La vara, las órdenes para quien ejecuta y para quien evalúa
> están en el [README del hito](README.md) y obligan aquí.

## Contexto

GraphQL existe hoy solo en Request, como un tipo de body:

- El body: `packages/schema/src/request/request-body.ts:18`,
  `{ type: 'graphql'; query; variables; operationName? }`; su esquema zod en
  `packages/schema/src/request/request-item-schema.ts:95`.
- El editor: `apps/sync/src/renderer/features/requests/components/body/GraphqlBody.tsx` (query
  sobre variables en un `SplitPane`, `OperationSelect`, `GraphqlSchemaStatus`), con
  `lib/graphql-body-query.ts`, `lib/graphql-schema-view.ts` y `lib/format-schema-time.ts` al lado.
  El hook `hooks/useGraphqlSchema.ts` pide el esquema por `syncBridge` y lee `@mandor/env` y
  `@mandor/collections`.
- El esquema llega solo por introspección HTTP: `apps/sync/src/main/graphql/graphql.handlers.ts`
  despacha el request con `INTROSPECTION_QUERY`; `introspection-of.ts:10` corta en
  `MAX_SCHEMA_BYTES = 16 * 1_048_576`; `schema-cache.ts` y `schema-key.ts` lo guardan en
  `.mandor/graphql/<ws>/<sha256>.json` (`packages/store-fs/src/graphql/graphql-schema-path.ts`).
  La caché guarda la introspección en JSON (`packages/schema/src/graphql/graphql-schema-cache.ts`).
- `@mandor/graphql` (puro) exporta `operationsOf`, `graphqlPayload`, `graphqlErrorsOf`,
  `INTROSPECTION_QUERY`, `schemaOf`, `graphqlDiagnostics` y `graphqlSuggestions`. No hay árbol de
  campos, ni constructor de query, ni documentación de tipos.

Duele: un servidor sin introspección (lo normal en producción) deja el editor ciego; armar una
query exige saberse el esquema de memoria; y Realtime (plan 03) necesita todo esto, que hoy vive
dentro de `apps/sync`.

## Decisiones base

- **Un esquema se lee de texto SDL o de JSON de introspección.** Son los dos archivos que publica
  un servidor o una herramienta (`schema.graphql`, `schema.json`). El SDL se guarda tal cual; el
  JSON se guarda como SDL impreso (`printSchema(buildClientSchema(…))`): una sola forma en disco,
  legible y con diff.
- **Un esquema guardado son dos archivos:** `workspaces/<ws>/graphql-schemas/<id>.yaml` (`name`) y
  `<id>.graphql` (el SDL crudo). El SDL queda usable por otras herramientas, sin los escapes que
  YAML mete a un texto de un mega, y listar lee solo los YAML pequeños.
- **La caché de introspección no cambia de forma ni de sitio** (`.mandor/`, local, JSON). Sin
  migración.
- **El constructor edita texto por rangos del AST**, nunca reimprime el documento: comentarios,
  orden, alias y formato del usuario se quedan. GraphiQL y sus explorers reimprimen con `print` y
  los pierden.
- **El editor, el explorador y la documentación viven en `@mandor/graphql-editor`**, paquete de
  feature (dom, depende de `@mandor/shell`). La forma de obtener el esquema (HTTP en Request,
  socket en Realtime) queda en cada app.
- **El explorador y la documentación se montan ya en el body GraphQL de Request**; el plan 02 los
  lleva a la pestaña del tipo GraphQL sin rehacerlos.

## No entra aquí

- El tipo de item GraphQL, el selector de esquema y el uso de un esquema guardado desde un request:
  plan 02.
- Todo Realtime: plan 03.
- Importar un esquema desde una URL: fuera de H13. La introspección cubre el servidor vivo; un SDL
  publicado se descarga y se importa como archivo.
- Editar el SDL dentro de Mandor: fuera. El archivo es del usuario; se reemplaza importando otro.

## Librerías antes que código

| Pieza                                  | Candidata                                                       | Decisión                                                                                                             |
| -------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Leer SDL e introspección, imprimir SDL | `graphql` 17.1.0, MIT, 2026-11-04 (ya en `@mandor/graphql`)     | Entra: `parse`, `buildASTSchema`, `buildClientSchema`, `validateSchema`, `printSchema`.                              |
| AST con rangos para el constructor     | `graphql` (`parse` deja `loc.start`/`loc.end` en cada nodo)     | Entra. Ninguna librería edita una query conservando bytes.                                                           |
| Explorador de campos                   | `@graphiql/plugin-explorer` 5.1.5, MIT, 2026-08-30              | Descartada: trae el React, el tema y el estado de GraphiQL, choca con `@mandor/ui` y reimprime la query con `print`. |
| Documentación de tipos                 | `@graphiql/react` (DocExplorer)                                 | Descartada por lo mismo. Los datos salen de `graphql` en una función pura.                                           |
| Editar el JSON de variables            | `jsonc-parser` 3.3.1, MIT, 2026-07-16 (ya en `@mandor/graphql`) | Entra: `parseTree`, `modify`, `applyEdits`.                                                                          |
| Lista larga del árbol                  | `@tanstack/react-virtual` vía `@mandor/ui` (ya en el repo)      | Entra, como pintan sus listas las colecciones.                                                                       |

No entra ninguna dependencia nueva al repo; `@mandor/graphql-editor` declara las que ya usan sus
vecinos, con la misma versión exacta.

## Las dos apps

| Pieza                                                    | Dónde vive                                         | Quién la usa                                |
| -------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------- |
| `schemaFromText`, árbol, constructor, documentación      | `@mandor/graphql` (puro)                           | Request (01, 02), Realtime (03)             |
| Caché de introspección                                   | `@mandor/store-fs`                                 | main de Request (01), main de Realtime (03) |
| Esquemas guardados: forma, disco, commits, IPC, handlers | `@mandor/schema`, `store-fs`, `git`, `ipc`, `host` | las dos apps, por el puente común           |
| Editor, explorador, documentación                        | `@mandor/graphql-editor`                           | Request (01), Realtime (03)                 |

Los handlers de esquemas guardados se registran en `packages/host/src/runtime/register-handlers.ts`,
que montan las dos apps: entran en las dos en la fase 4.

## Criterios de entrada

- `@mandor/graphql-editor`: dos consumidores reales en el mismo PR del hito, Request (planes 01 y 02) y Realtime (plan 03). Se crea en el plan 01 porque Request ya lo monta. Ningún paquete
  existente sirve: `ui` no conoce dominio (`ui-knows-no-domain`) y ninguna feature puede importar
  otra.
- Nada más es paquete nuevo: los esquemas guardados entran en paquetes que ya existen.

### [x] Fase 1: Un esquema se lee de un texto SDL o de introspección, con su motivo cuando no sirve, y su caché sale de Request

**Objetivo.** Cualquier texto de esquema se convierte en `GraphQLSchema` o en un rechazo con
motivo, y la caché de introspección la pueden usar las dos apps.

```check
file packages/graphql/src/sdl/schema-from-text.ts
tested packages/graphql/src/sdl/schema-from-text.ts
exports @mandor/graphql schemaFromText
exports @mandor/graphql MAX_SCHEMA_BYTES
file packages/store-fs/src/graphql/graphql-schema-cache.ts
tested packages/store-fs/src/graphql/graphql-schema-cache.ts
file packages/store-fs/src/graphql/graphql-schema-key.ts
tested packages/store-fs/src/graphql/graphql-schema-key.ts
exports @mandor/store-fs readGraphqlSchemaCache
exports @mandor/store-fs graphqlSchemaKey
no-file apps/sync/src/main/graphql/schema-cache.ts
no-file apps/sync/src/main/graphql/schema-key.ts
absent apps/sync/src/main/graphql/introspection-of.ts "MAX_SCHEMA_BYTES = "
```

**Cambios.**

- `packages/graphql/src/sdl/schema-from-text.ts`, contrato:

    ```ts
    /** Lo más que puede pesar un esquema, en bytes UTF-8. Lo aplica quien lee bytes (main). */
    export const MAX_SCHEMA_BYTES = 16 * 1_048_576;
    export type SchemaRefusal = 'empty' | 'not-json' | 'no-schema' | 'invalid';
    export type SchemaFromText =
        | { ok: true; schema: GraphQLSchema; sdl: string }
        | { ok: false; refusal: SchemaRefusal; detail?: string };
    export function schemaFromText(text: string): SchemaFromText;
    ```

    Reglas, en este orden: texto vacío o solo blancos → `empty`. Primer carácter no blanco `{` →
    JSON: `JSON.parse` falla → `not-json` con el mensaje del parser en `detail`; acepta
    `{ data: { __schema } }` y `{ __schema }`; sin `__schema` → `no-schema` (con `errors[0].message`
    en `detail` si el JSON trae `errors`); construye con `schemaOf` (no se escribe una segunda
    construcción) y devuelve `sdl = printSchema(schema)`. Cualquier otro texto → SDL: `parse` falla
    → `invalid` con mensaje y línea:columna; un documento con operaciones o fragments → `invalid`
    (no es un esquema); `buildASTSchema` lanza o `validateSchema` devuelve errores → `invalid` con
    el primero; `sdl` es el texto recibido, intacto. El tamaño no se mide aquí: lo corta quien lee
    los bytes, antes de leerlos.

- `MAX_SCHEMA_BYTES` sale de `apps/sync/src/main/graphql/introspection-of.ts`, que lo importa.
- `apps/sync/src/main/graphql/schema-cache.ts` → `packages/store-fs/src/graphql/graphql-schema-cache.ts`
  (`readGraphqlSchemaCache`, `writeGraphqlSchemaCache`) y `schema-key.ts` →
  `packages/store-fs/src/graphql/graphql-schema-key.ts` (`graphqlSchemaKey`). Misma conducta,
  mismo archivo en disco; sus tests se mudan con ellos a `packages/store-fs/tests/graphql/`.
  `graphql.handlers.ts` los importa de `@mandor/store-fs`.
- Tests de `schema-from-text` con fixtures reales: SDL con descripciones `"""`, comentarios `#`,
  CRLF y `extend type`; la introspección de ese mismo esquema (`introspectionFromSchema`) con y
  sin `data`; JSON roto; JSON sin `__schema`; JSON con solo `errors`; SDL con error de sintaxis;
  SDL sin `Query`; un documento de operaciones; blancos. Cobertura 100 %.

**No hacer.** Nada que guarde esquemas en el workspace (fase 3). No tocar la forma de la caché.

**Cierre.** `npm run ci:check -- packages/graphql packages/store-fs apps/sync/src/main/graphql`,
`npm run ci:test -- packages/graphql packages/store-fs apps/sync/tests/unit-node`, `npm run plans`.

### [x] Fase 2: El árbol de campos, el constructor de la query y la documentación de tipos son funciones puras

**Objetivo.** Dado un esquema, se listan los campos de cualquier nivel, se marca o desmarca un
campo o un argumento en la query del usuario cambiando solo su rango, y se describe cualquier
tipo.

```check
file packages/graphql/src/tree/field-path.ts
tested packages/graphql/src/tree/field-path.ts
file packages/graphql/src/tree/fields-of.ts
tested packages/graphql/src/tree/fields-of.ts
file packages/graphql/src/builder/selected-paths-of.ts
tested packages/graphql/src/builder/selected-paths-of.ts
file packages/graphql/src/builder/with-field.ts
tested packages/graphql/src/builder/with-field.ts
file packages/graphql/src/builder/with-argument.ts
tested packages/graphql/src/builder/with-argument.ts
file packages/graphql/src/docs/type-docs-of.ts
tested packages/graphql/src/docs/type-docs-of.ts
exports @mandor/graphql rootsOf
exports @mandor/graphql fieldsOf
exports @mandor/graphql selectedPathsOf
exports @mandor/graphql withField
exports @mandor/graphql withArgument
exports @mandor/graphql typeDocsOf
```

**Cambios.** Contratos públicos (lo interno, como el aplicador de ediciones, es del ejecutor):

```ts
export type OperationKind = 'query' | 'mutation' | 'subscription';
/** Un paso: un campo, o un fragmento en línea sobre un tipo concreto de un tipo abstracto. */
export type FieldStep = { field: string } | { on: string };
export type FieldPath = readonly FieldStep[];
export function pathKey(path: FieldPath): string; // "hero/on:Droid/primaryFunction"
export function argumentKey(path: FieldPath, argument: string): string; // "hero(episode)"

export function rootsOf(schema: GraphQLSchema): { operation: OperationKind; typeName: string }[];
export type TreeArgument = {
    name: string;
    typeLabel: string; // "[ID!]!"
    required: boolean;
    description?: string;
    defaultValue?: string;
};
export type TreeNode =
    | {
          kind: 'field';
          name: string;
          typeLabel: string;
          leaf: boolean;
          args: TreeArgument[];
          description?: string;
          deprecation?: string;
      }
    | { kind: 'on'; typeName: string };
/** Los hijos de un nivel; `undefined` si el camino ya no existe en este esquema. */
export function fieldsOf(
    schema: GraphQLSchema,
    operation: OperationKind,
    path: FieldPath,
): TreeNode[] | undefined;

export type BuilderText = { query: string; variables: string; operationName?: string | undefined };
export type BuilderResult =
    | { ok: true; text: BuilderText; variablesUntouched: boolean }
    | { ok: false; reason: 'syntax'; at: { line: number; column: number } }
    | { ok: false; reason: 'unknown-path' };
/** La operación en curso y las claves (`pathKey`, `argumentKey`) que tiene marcadas. */
export function selectedPathsOf(text: BuilderText): {
    operation: OperationKind | undefined;
    keys: ReadonlySet<string>;
};
export function withField(
    text: BuilderText,
    schema: GraphQLSchema,
    target: { operation: OperationKind; path: FieldPath },
    selected: boolean,
): BuilderResult;
export function withArgument(
    text: BuilderText,
    schema: GraphQLSchema,
    target: { operation: OperationKind; path: FieldPath; argument: string },
    selected: boolean,
): BuilderResult;

export type TypeDocs = {
    name: string;
    kind: 'object' | 'interface' | 'union' | 'enum' | 'input' | 'scalar';
    description?: string;
    fields: {
        name: string;
        typeLabel: string;
        args: TreeArgument[];
        description?: string;
        deprecation?: string;
    }[];
    enumValues: { name: string; description?: string; deprecation?: string }[];
    possibleTypes: string[];
    interfaces: string[];
};
export function typeDocsOf(schema: GraphQLSchema, typeName: string): TypeDocs | undefined;
export function typeNamesOf(schema: GraphQLSchema): string[]; // sin los `__` de introspección, ordenados
```

Reglas del constructor, todas con test:

- **Operación en curso.** La de `operationName` si existe en el documento; si no, la única; con
  varias y ninguna elegida, ninguna. Un clic en un campo de una raíz distinta de la operación en
  curso (o sin operación en curso) usa la primera operación de esa raíz y la deja elegida; si no
  hay, añade una al final, separada por una línea en blanco, llamada `Query1`, `Mutation1` o
  `Subscription1` (el primer `N` libre) y la deja elegida. Si el documento tenía una sola
  operación anónima, antes de añadir la segunda se le pone nombre (`{` y `query {` pasan a
  `query Query1 {`): GraphQL exige nombres cuando hay más de una.
- **Marcar un campo.** Se añade la cadena que falte desde la raíz hasta él. Un campo compuesto
  entra con `{ __typename }`; un conjunto que solo tiene `__typename` lo pierde al ganar su primer
  campo real. Un campo ya presente (también con alias) no se duplica. Lo nuevo va al final de su
  conjunto, en línea nueva, con la sangría de su hermano anterior; sin hermanos, la del padre más
  una unidad. La unidad y el fin de línea se detectan del documento (tabulador o espacios, `\r\n`
  o `\n`); sin pistas, dos espacios y `\n`.
- **Desmarcar un campo.** Se borra cada selección de ese campo en ese conjunto (con alias
  incluido) con su subselección y el blanco que la separaba; no queda línea vacía. Un conjunto que
  se queda vacío se lleva a su campo, hacia arriba; una operación que se queda sin campos se borra
  entera. Nunca se escribe `{ }`.
- **Fragmentos.** Los en línea (`... on Droid`) se recorren. Los con nombre son opacos: no se
  entra en ellos ni se editan; lo que solo llega por uno no sale marcado.
- **Marcar un argumento.** `campo(arg: $arg)` (o `, arg: $arg` tras el último), la definición
  `$arg: Tipo` en la operación (con su paréntesis si no había; una anónima `{` pasa a
  `query ($arg: Tipo) {`) y la clave `"arg"` en el JSON de variables con un valor de muestra si no
  estaba: `""` para String, ID y escalares propios, `0` para Int y Float, `false` para Boolean, el
  primer valor para un enum, `[]` para una lista, `{}` para un input. Si `$arg` ya existe con otro
  tipo, `$arg2`, `$arg3`… (el primero libre); con el mismo tipo, se reutiliza. El JSON se edita con
  `jsonc-parser` (`modify` + `applyEdits`, con la sangría que ya tiene); si no es un objeto o no
  se lee (un `{{var}}` lo rompe), no se toca y `variablesUntouched` es `true`.
- **Desmarcar un argumento.** Sale `arg: valor` con su coma; sin argumentos, sale el paréntesis.
  Una variable que ya nadie usa en esa operación pierde su definición (y el paréntesis si quedan
  cero). El JSON de variables no se toca: es texto del usuario y el servidor ignora claves que la
  operación no define.
- **Sin cambio posible.** Error de sintaxis → `{ ok: false, reason: 'syntax', at }` con la
  posición del primer error, y nada se edita. Un camino que el esquema ya no tiene → `unknown-path`.
- **Bytes.** Todo lo que queda fuera de los rangos editados sale idéntico. Un test por regla
  compara el texto entero esperado, no un fragmento, con comentarios, CRLF y tabuladores.

`fieldsOf` y `typeDocsOf` miran un nivel o un tipo y nada más: ningún recorrido del esquema
entero. `selectedPathsOf` recorre el documento, no el esquema.

**No hacer.** Nada de React. Nada que lea esquemas guardados.

**Cierre.** `npm run ci:test -- packages/graphql` con cobertura 100 % del paquete,
`npm run ci:check -- packages/graphql`, `npm run plans`.

### [x] Fase 3: Un esquema importado vive en el workspace, en disco y en el bundle, y cada escritura deja su commit

**Objetivo.** El núcleo guarda, lee, lista, renombra y borra esquemas del workspace, y el bundle
de Mandor los lleva.

```check
file packages/schema/src/graphql/graphql-block.ts
tested packages/schema/src/graphql/graphql-block.ts
file packages/schema/src/saved-graphql-schema/saved-graphql-schema.ts
tested packages/schema/src/saved-graphql-schema/saved-graphql-schema.ts
exports @mandor/schema graphqlBlockSchema
exports @mandor/schema SavedGraphqlSchema
file packages/store-fs/src/saved-graphql-schema/write-saved-graphql-schema.ts
tested packages/store-fs/src/saved-graphql-schema/write-saved-graphql-schema.ts
file packages/store-fs/src/saved-graphql-schema/list-saved-graphql-schemas.ts
tested packages/store-fs/src/saved-graphql-schema/list-saved-graphql-schemas.ts
exports @mandor/store-fs writeSavedGraphqlSchema
contains packages/git/src/repo/commit-message.ts "import-graphql-schema"
contains packages/schema/src/bundle/workspace-bundle-schema.ts "graphqlSchemas"
```

**Cambios.**

- `packages/schema/src/graphql/graphql-block.ts`: el bloque que comparten el body de hoy, el
  request GraphQL (02) y la operación de Realtime (03):

    ```ts
    export type GraphqlBlock = {
        query: string;
        variables: string;
        operationName?: string | undefined;
    };
    /** `query` y `variables` con default `''`. */
    export declare const graphqlBlockSchema: z.ZodType<GraphqlBlock>;
    ```

    La variante `graphql` de `requestBodySchema` pasa a construirse con él, sin cambiar lo que
    acepta (los tests de hoy lo prueban).

- `packages/schema/src/saved-graphql-schema/saved-graphql-schema.ts`:

    ```ts
    export type SavedGraphqlSchema = { id: string; name: string; sdl: string };
    export type SavedGraphqlSchemaEntry = Pick<SavedGraphqlSchema, 'id' | 'name'>;
    /** El `.yaml`: `{ name }`. Las claves que no conoce se conservan al escribir. */
    export declare const savedGraphqlSchemaFileSchema: z.ZodType<{ name: string }>;
    ```

- `packages/store-fs/src/saved-graphql-schema/`, un archivo por operación, sobre
  `workspaces/<ws>/graphql-schemas/<id>.yaml` y `<id>.graphql`:
    - `listSavedGraphqlSchemas(root, workspaceId)`: entradas `{ id, name }` ordenadas por nombre,
      como ordenan los entornos. Lee solo los `.yaml`; lista un id solo si están sus dos archivos.
    - `readSavedGraphqlSchema(root, workspaceId, id)`: los dos archivos; un `.graphql` de más de
      `MAX_SCHEMA_BYTES` se rechaza por `stat`, sin leerlo; un par incompleto es «no existe».
    - `writeSavedGraphqlSchema(root, workspaceId, { id?, name, sdl })`: sin `id` crea uno con el
      generador de ids únicos que usan los entornos; con `id` reemplaza el SDL y conserva el
      nombre si no viene otro. Orden: `.graphql` primero, `.yaml` después; un corte entre los dos
      deja un `.graphql` huérfano que nadie lista, nunca un `.yaml` que apunta a nada. El `.yaml`
      se edita en su sitio (como los items), conservando comentarios y claves ajenas.
    - `renameSavedGraphqlSchema` edita el `name` del `.yaml` en su sitio.
    - `deleteSavedGraphqlSchema` borra el `.yaml` primero y el `.graphql` después.
- `packages/git/src/repo/commit-message.ts`: `import-graphql-schema`, `update-graphql-schema`,
  `rename-graphql-schema`, `delete-graphql-schema`, cada uno con `name`. Cada escritura de arriba
  deja un commit por el mismo camino que los entornos.
- `packages/schema/src/bundle/workspace-bundle-schema.ts`: `graphqlSchemas` (lista de
  `SavedGraphqlSchema`, vacía por defecto); `packages/interop-formats/src/mandor/` la escribe y la
  lee. Importar un bundle sobre un workspace que ya tiene ese id le da uno nuevo; el plan 02 hace
  que los items que lo nombran lo sigan.
- Tests de store-fs sobre disco temporal: ida y vuelta byte a byte de un SDL con CRLF, tabuladores
  y espacios al final de línea; huérfanos en las dos direcciones; renombrar conservando un
  comentario del `.yaml`; `.graphql` demasiado grande; commit por escritura.

**No hacer.** Ni IPC ni interfaz. Nada lee esquemas guardados desde un request.

**Cierre.** `npm run ci:test -- packages/schema packages/store-fs packages/git packages/interop-formats`,
`npm run ci:check` sobre las mismas rutas, `npm run plans`.

### [x] Fase 4: Las dos apps listan, leen, importan, reemplazan, renombran y borran esquemas guardados por el puente común

**Objetivo.** Una ventana de cualquiera de las dos apps maneja los esquemas del workspace por
`bridge.savedGraphqlSchemas`, con la importación de archivo en main.

```check
file packages/ipc/src/saved-graphql-schema/saved-graphql-schema-area.ts
tested packages/ipc/src/saved-graphql-schema/saved-graphql-schema-area.ts
contains packages/ipc/src/bridge/core-bridge.ts "savedGraphqlSchemas"
file packages/host/src/saved-graphql-schema/saved-graphql-schema.handlers.ts
tested packages/host/src/saved-graphql-schema/saved-graphql-schema.handlers.ts
file packages/host/src/preload/bridges/saved-graphql-schema-bridge.ts
tested packages/host/src/preload/bridges/saved-graphql-schema-bridge.ts
contains packages/host/src/runtime/register-handlers.ts "registerSavedGraphqlSchemaHandlers"
contains packages/ipc/src/testing/fake-bridge.ts "savedGraphqlSchemas"
contains packages/ipc/src/result/error-code.ts "graphql-schema-invalid"
```

**Cambios.**

- `packages/ipc/src/saved-graphql-schema/`: un archivo por canal con su zod de ida y de vuelta,
  como `packages/ipc/src/environment/`, y el área:

    ```ts
    export type SavedGraphqlSchemaArea = {
        list: (input: { workspaceId: string }) => Promise<Result<SavedGraphqlSchemaEntry[]>>;
        read: (input: { workspaceId: string; id: string }) => Promise<Result<SavedGraphqlSchema>>;
        /** Pide un archivo con el diálogo del sistema y lo guarda; `null`: nadie eligió archivo. */
        import: (input: {
            workspaceId: string;
            replaceId?: string;
        }) => Promise<Result<SavedGraphqlSchemaEntry | null>>;
        rename: (input: { workspaceId: string; id: string; name: string }) => Promise<Result<void>>;
        delete: (input: { workspaceId: string; id: string }) => Promise<Result<void>>;
    };
    ```

    Canales nuevos en `packages/ipc/src/channel/channels.ts`; `CoreBridge` gana
    `savedGraphqlSchemas`; `fake-bridge.ts` la implementa en memoria con la misma conducta.

- `packages/ipc/src/result/error-code.ts`: `graphql-schema-empty`, `graphql-schema-not-json`,
  `graphql-schema-no-schema`, `graphql-schema-invalid`, `graphql-schema-too-large`,
  `graphql-schema-missing`, cada uno con su texto en `errors.json` (es, en). El `detail` de
  `schemaFromText` viaja como hoy viaja el de `graphql-introspection`. Una tabla tipada lleva de
  `SchemaRefusal` a código.
- `packages/host/src/saved-graphql-schema/saved-graphql-schema.handlers.ts`
  (`registerSavedGraphqlSchemaHandlers`), registrado en `register-handlers.ts`. `import`: diálogo
  de abrir con filtros GraphQL (`graphql`, `graphqls`, `gql`) y JSON (`json`); `stat` antes de
  leer (más de `MAX_SCHEMA_BYTES` → `graphql-schema-too-large`); lee UTF-8 sin BOM;
  `schemaFromText`; nombre = nombre del archivo sin extensión (si no vale como nombre, el texto
  i18n «Esquema GraphQL»). Lo que vuelve a la ventana es `{ id, name }`: ninguna ruta.
- `packages/host/src/preload/bridges/saved-graphql-schema-bridge.ts` y su entrada en
  `create-bridge.ts`.
- Tests: contrato del área contra el doble; handlers contra disco y repo git temporales con el
  diálogo doblado como ya se dobla en los handlers de importación; cada código de error.

**No hacer.** Ninguna interfaz que llame al área (plan 02). Sin eventos de cambio: la lista se pide
cuando se necesita.

**Cierre.** `npm run ci:test -- packages/ipc packages/host`, `npm run ci:check` sobre las mismas
rutas, `npm run plans`.

### [x] Fase 5: El editor GraphQL vive en `@mandor/graphql-editor` y Request lo monta desde ahí

**Objetivo.** El editor de query y variables, el estado del esquema y el selector de operación
salen de `apps/sync` a un paquete que la segunda app podrá montar, sin cambiar lo que se ve.

```check
file packages/graphql-editor/package.json
contains packages/graphql-editor/package.json "@mandor/shell"
file packages/graphql-editor/src/components/editor/GraphqlEditor.tsx
tested packages/graphql-editor/src/components/editor/GraphqlEditor.tsx
exports @mandor/graphql-editor GraphqlEditor
file packages/i18n/src/lang/es/graphql.json
contains apps/sync/package.json "@mandor/graphql-editor"
no-file apps/sync/src/renderer/features/requests/components/body/GraphqlBody.tsx
no-file apps/sync/src/renderer/features/requests/components/body/GraphqlSchemaStatus.tsx
no-file apps/sync/src/renderer/features/requests/components/body/OperationSelect.tsx
no-file apps/sync/src/renderer/features/requests/lib/graphql-schema-view.ts
no-file apps/sync/src/renderer/features/requests/lib/graphql-body-query.ts
```

**Cambios.**

- `packages/graphql-editor/` con la forma de paquete de siempre (`package.json` `@mandor/graphql-editor`,
  `exports` a `./src/index.ts`, `tests/` espejo). Depende de `@mandor/graphql`, `i18n`, `icons`,
  `ipc` (tipos), `schema`, `shell` y `ui`, de `graphql` y de `react`, con las versiones exactas
  del repo. Al depender de `shell` es feature: no importa otra feature.
- Se mudan, con sus tests: `GraphqlBody.tsx` → `components/editor/GraphqlEditor.tsx` (nombre nuevo: ya no
  es solo un body), `GraphqlSchemaStatus.tsx`, `OperationSelect.tsx`, `lib/graphql-body-query.ts`
  → `lib/with-graphql-query.ts`, `lib/graphql-schema-view.ts`, `lib/format-schema-time.ts`.
- El editor trabaja sobre `GraphqlBlock`, no sobre `RequestBody`; Request traduce su body en el
  sitio que hoy monta `GraphqlBody`. `useGraphqlSchema.ts` se queda en `apps/sync`: cómo se pide el
  esquema es de cada app, y entra al editor como dato.
- Composición en árbol (skill `react-components`): `GraphqlEditor` es el contenedor con el bloque,
  su cambio y la vista del esquema; las partes (la query con sus variables, el estado del esquema,
  el selector de operación) son hijas que lo leen. Ninguna parte ni marcado llega por prop.
- Los textos del editor pasan de `requests.json` a un espacio nuevo `graphql.json` (es, en);
  `npm run i18n`.
- `apps/sync/package.json` gana `@mandor/graphql-editor` en `devDependencies` (va empaquetado).

**No hacer.** Ningún explorador ni documentación (fase 6). Realtime no lo monta todavía (plan 03):
no se añade a su `package.json`.

**Cierre.** `npm run ci:test -- packages/graphql-editor apps/sync/tests/unit-dom`,
`npm run ci:check` sobre lo tocado, `npm run plans`. Con `npm run dev:sync`: un body GraphQL se ve
y se comporta igual que antes (sugerencias, diagnóstico, selector de operación, estado del
esquema).

### [ ] Fase 6: El explorador de campos y la documentación construyen y explican la query con clics

**Objetivo.** En el body GraphQL de Request se marca un campo o un argumento en un árbol y la
query se escribe sola; y se lee la documentación de cualquier tipo sin salir del editor.

```check
file packages/graphql-editor/src/components/explorer/FieldExplorer.tsx
tested packages/graphql-editor/src/components/explorer/FieldExplorer.tsx
file packages/graphql-editor/src/components/docs/SchemaDocs.tsx
tested packages/graphql-editor/src/components/docs/SchemaDocs.tsx
exports @mandor/graphql-editor FieldExplorer
exports @mandor/graphql-editor SchemaDocs
matches apps/sync/src/renderer/features/requests /FieldExplorer/
```

**Cambios.**

- `FieldExplorer` (parte de `GraphqlEditor`, panel izquierdo en un `SplitPane` con `useSplit`):
    - Cabecera: una pestaña por raíz que el esquema tiene (`rootsOf`), y un campo de filtro
      (con borde, fondo del padre) que filtra por nombre, sin distinguir mayúsculas, los campos de
      los niveles ya cargados.
    - Filas virtualizadas con la lista de `@mandor/ui`; un nivel se calcula con `fieldsOf` al
      expandirse y se guarda por `pathKey` mientras vive el panel. Cada fila: chevron si es
      compuesto, casilla, nombre, tipo en texto atenuado; argumentos como filas hijas del campo
      expandido; los fragmentos en línea como filas `on Tipo`. Un campo obsoleto, atenuado y con
      su motivo en el tooltip.
    - Casilla → `withField` / `withArgument`; el resultado reemplaza el bloque entero por el
      cambio del editor. `variablesUntouched` se dice en una línea bajo la cabecera.
    - Las marcas salen de `selectedPathsOf`, que corre solo cuando cambia la query.
    - Error de sintaxis: una línea arriba lo dice; un clic en una casilla lleva el cursor del
      editor de query al error (si `CodeEditor` no sabe llevar el cursor a una posición, se le
      enseña en `@mandor/ui` en esta fase).
    - Teclado y roles de árbol como el árbol de colecciones: flechas, Enter expande, Espacio marca.
- `SchemaDocs` (panel derecho que abre y cierra un `IconButton` con tooltip en la barra del
  editor): búsqueda de tipos por nombre (`typeNamesOf`), vista de un tipo (`typeDocsOf`) con sus
  campos, argumentos, valores, tipos posibles e interfaces; cada nombre de tipo navega; atrás
  vuelve por una pila. Descripciones con el markdown de `@mandor/ui` (HTML crudo apagado).
- Una fila del explorador tiene, al pasar o con foco, un `IconButton` «Ver documentación» que abre
  `SchemaDocs` en el tipo del campo.
- Sin esquema: el explorador y la documentación dicen por qué (no hay, falló, se está pidiendo) con
  la misma vista de estado que ya usa el editor, y la acción de pedirlo.
- Tests jsdom: marcar y desmarcar escriben la query esperada; filtro; teclado; error de sintaxis;
  navegación de la documentación; un esquema de 5 000 tipos no pinta más filas que las visibles.

**No hacer.** Ni selector de esquema guardado ni tipo GraphQL (plan 02).

**Cierre.** `npm run ci:test -- packages/graphql-editor apps/sync/tests/unit-dom`,
`npm run ci:check` sobre lo tocado, `npm run ci:verify` (cierre del plan), `npm run plans`. Con
`npm run dev:sync` y un servidor GraphQL con introspección: marcar campos y argumentos arma la
query y las variables; desmarcar las limpia; la documentación navega; claro y oscuro.

## Evaluación

Para quien evalúa este plan, además del README del hito:

- **Primero el constructor** (`packages/graphql/src/builder/`): leer los tests buscando lo que
  falta. Casos que deben estar: alias, el mismo campo dos veces en un conjunto, una sola línea
  (`{ a b c }`), CRLF, tabuladores, comentarios entre campos, varias operaciones sin elegir,
  anónima que pasa a nombrada, shorthand `{` con argumentos, fragmentos con nombre, variable
  existente con otro tipo, variables con `{{var}}`, borrar el último campo de la última
  operación. Cada test compara el texto entero.
- **`schemaFromText`**: ningún camino lanza; cada rechazo lleva el motivo correcto; el SDL vuelve
  intacto.
- **Disco**: orden de escritura y borrado de los dos archivos; un `.yaml` editado a mano con
  comentarios sobrevive a renombrar; nada de esto toca la caché de `.mandor/`.
- **IPC**: zod en los dos bordes; un archivo enorme no se lee; ninguna ruta vuelve a la ventana.
- **Interfaz**: el explorador no recorre el esquema entero (mirar qué corre por render y por
  tecla); el árbol es accesible con teclado; nada deshabilitado.

## Deudas

Ninguna todavía.
