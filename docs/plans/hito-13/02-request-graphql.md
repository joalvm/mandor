# Plan 02 — Request crea, edita, guarda y envía requests GraphQL como tipo propio

> Escrito el 2026-12-09 al abrir H13. La vara, las órdenes para quien ejecuta y para quien evalúa
> están en el [README del hito](README.md) y obligan aquí. Usa lo que deja el
> [plan 01](01-nucleo-graphql.md).

## Contexto

- Hoy GraphQL es un tipo de body de un request HTTP
  (`apps/sync/src/renderer/features/requests/components/body/body-kinds.ts`: `EMPTY_BODIES.graphql`,
  `BODY_TYPE_KEYS.graphql: 'bodyGraphql'`, grupo «Otros»). Un request GraphQL arrastra selector de
  método, selector de body y sección de JSON Schema, y nada de eso le sirve. Postman, Bruno e
  Insomnia lo tratan como un tipo de request propio.
- Los tipos de item: `packages/collections/src/item-leaf-registry.ts` (`ItemKindLogic`, con
  `newLabel`: cada tipo declarado gana su entrada en «Nuevo»). Request declara uno,
  `apps/sync/src/renderer/features/requests/RequestItemKind.tsx`, montado en
  `apps/sync/src/renderer/app/SyncTabKinds.tsx`. Las secciones de la pestaña:
  `apps/sync/src/renderer/features/requests/lib/request-section.ts` (ya existe una `schema`: el JSON
  Schema del body).
- El árbol toma el tipo del sobre del archivo (`packages/store-fs/src/collection/read-collection-tree.ts:133`)
  y la marca del método (`packages/schema/src/collection/collection-item-mark.ts:11`). Un tipo que
  la ventana no conoce se lista y abre una página que lo dice (`itemLeaf` devuelve `undefined`):
  una 0.1.x lee un item `graphql` sin romper.
- `packages/store-fs/src/repo/load-repo.ts:15`: un repo sellado con un formato más nuevo no se abre
  («saved by a newer version of Mandor»). Subir `REPO_FORMAT` dejaría a la 0.1.x sin el origen
  entero.
- Envío: `packages/ipc/src/request/request-send.ts` recibe `request: requestItemSchema`; el runner
  (`packages/runner/src/request/`) trabaja sobre `RequestItem`; el payload GraphQL sale en
  `request-body-bytes.ts:58`, las plantillas en `request-templates.ts:55`, y lo que ve un script en
  `request-photo.ts:25` (solo el tipo).
- El historial guarda el request tal como salió (`packages/schema/src/history/history-entry-schema.ts`:
  método, url, cabeceras, body), con objetos estrictos.
- Interop: Postman, Insomnia y Bruno traen bodies GraphQL al IR y los devuelven
  (`packages/interop-core/src/workspace/body-of-request.ts`,
  `packages/interop-core/src/resource/storable-kind.ts`, `*/export/body-document.ts`).
- CLI y MCP: `create_request`, `update_request`, `send_request`, `run_collection`, `get_item` y
  `list_items` en `apps/cli/src/mcp/`; los objetivos de una corrida en
  `packages/runner/src/collection/run-targets.ts`; la skill en `apps/cli/skill/mandor/SKILL.md`.

## Decisiones base

- **El request GraphQL es un tipo de item, `kind: graphql`.** Comparte con HTTP todo menos método,
  body y JSON Schema:

    ```ts
    export type GraphqlRequestItem = Omit<RequestItem, 'method' | 'body' | 'bodySchema'> & {
        graphql: GraphqlBlock;
        /** Id de un esquema guardado del workspace; sin él, el esquema sale de la introspección. */
        schema?: string | undefined;
    };
    ```

- **En el cable es POST** con `Content-Type: application/json` y, si nadie puso otro,
  `Accept: application/graphql-response+json, application/json;q=0.9` (borrador GraphQL over HTTP).
  Una cabecera `Accept` del request, de una carpeta o de un script gana.
- **Un solo camino de envío.** El runner convierte a la entrada lo que recibe en `HttpSend` (un
  request HTTP cuyo body puede ser `graphql`) y nada de lo de abajo vuelve a preguntar el tipo.
- **El IPC lleva el item con su tipo** (`SendableItem`, discriminado por `kind` como el archivo).
- **Lo viejo se convierte al leer, sin subir `REPO_FORMAT`** (motivo en el contexto). Leer nunca
  escribe. Un request HTTP con body GraphQL y método POST se lee como request GraphQL; con otro
  método, como request HTTP con body JSON que lleva el mismo payload. La primera escritura de un
  item convertido lo deja en la forma nueva y conserva toda clave que no le toca.
- **Un script ve lo de hoy**: método `POST` y un body de tipo `graphql` sin texto, como ve hoy
  cualquier body que no es texto.

## No entra aquí

- GraphQL por GET, consultas persistidas, subida de archivos (multipart), lotes y entrega
  incremental (`@defer`, `@stream`): fuera de H13.
- Que un script lea o escriba la query y las variables: fuera; hoy tampoco lee un form.
- Convertir un request HTTP guardado en GraphQL: no se ofrece; se crea uno nuevo. El cambio de
  tipo es solo para lo que aún no se guardó.
- Realtime: plan 03.

## Librerías antes que código

| Pieza                    | Candidata                                         | Decisión                                                                                                                                            |
| ------------------------ | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payload GraphQL          | `graphqlPayload` de `@mandor/graphql` (ya existe) | Entra, sin cambios.                                                                                                                                 |
| Injerto de las variables | `jsonc-parser` 3.3.1 (ya en el repo)              | No entra en `schema`: no puede depender de él. Se concatena el texto de las variables dentro del objeto, que es el único injerto del hito (fase 4). |
| Snippets                 | `@readme/httpsnippet` (ya en el repo)             | Entra con `postData` JSON: no tiene modo GraphQL ni le hace falta.                                                                                  |

No entra ninguna dependencia nueva.

## Las dos apps

| Pieza                                                        | Dónde vive                                  | Quién la usa                |
| ------------------------------------------------------------ | ------------------------------------------- | --------------------------- |
| `GraphqlRequestItem`, `SendableItem`, conversión de lo viejo | `@mandor/schema`                            | Request, runner, CLI y MCP  |
| `HttpSend` y `httpSendOf`                                    | `@mandor/schema` (fase 4)                   | main de Request, CLI        |
| Glifo `graphql` y tono `text-method-graphql`                 | `@mandor/icons`, `@mandor/ui`               | Request (02), Realtime (03) |
| `SchemaSourcePicker`                                         | `@mandor/graphql-editor`                    | Request (02), Realtime (03) |
| Pestaña, secciones, creación y cambio de tipo                | `apps/sync/src/renderer/features/requests/` | Request                     |

Lo de Request se queda en Request por la diferencia de producto que el hito escribe al cerrar en
`mandor.md`: en Request GraphQL es un request con destino; en Realtime, un transporte (plan 03).

## Criterios de entrada

Nada nuevo aspira a `packages/` sin consumidor: el glifo, el tono y el selector de esquema los
monta Request aquí y Realtime en el plan 03, dentro del mismo PR del hito.

### [x] Fase 1: El request GraphQL existe como tipo de item y se envía por el camino de siempre

**Objetivo.** Un item `kind: graphql` se lee, se lista con su marca y se envía desde main y desde
la CLI, aunque la ventana todavía no sepa crearlo.

```check
file packages/schema/src/request/graphql-request-item-schema.ts
tested packages/schema/src/request/graphql-request-item-schema.ts
file packages/schema/src/request/sendable-item.ts
tested packages/schema/src/request/sendable-item.ts
exports @mandor/schema GRAPHQL_REQUEST_ITEM_KIND
exports @mandor/schema sendableItemSchema
file packages/runner/src/request/http-send.ts
tested packages/runner/src/request/http-send.ts
exports @mandor/schema httpSendOf
contains packages/ipc/src/request/request-send.ts "sendableItemSchema"
contains packages/schema/src/collection/collection-item-mark.ts "GRAPHQL_REQUEST_ITEM_KIND"
contains packages/runner/src/collection/run-targets.ts "isSentOverHttp"
```

**Cambios.**

- `packages/schema/src/request/`: `graphql-request-item.ts` (el tipo de arriba),
  `graphql-request-item-schema.ts` (los campos de `requestItemFields` menos `method`, `body` y
  `bodySchema`, más `graphql: graphqlBlockSchema` y `schema` opcional con `slugSchema`),
  `graphql-request-item-kind.ts` (`GRAPHQL_REQUEST_ITEM_KIND = 'graphql'`) y `sendable-item.ts`:

    ```ts
    export type SendableItem =
        | ({ kind: typeof REQUEST_ITEM_KIND } & RequestItem)
        | ({ kind: typeof GRAPHQL_REQUEST_ITEM_KIND } & GraphqlRequestItem);
    export declare const sendableItemSchema: z.ZodType<SendableItem>; // discriminada por `kind`
    ```

- `collection-item-mark.ts` y `collection-item-examples.ts` eligen por tabla de tipo: `request` →
  su método; `graphql` → `GQL`. Los ejemplos de respuesta valen igual para los dos tipos.
- `httpSendOf` nace en `packages/runner/src/request/http-send.ts`; la fase 4 lo sube a
  `packages/schema/src/request/http-send.ts`, porque los formatos lo leen y no dependen del runner:

    ```ts
    export type SendableBody = RequestBody | ({ type: 'graphql' } & GraphqlBlock);
    export type HttpSend = Omit<RequestItem, 'body'> & { body: SendableBody };
    export function httpSendOf(item: SendableItem): HttpSend;
    ```

    Para `graphql`: método `POST`, body `{ type: 'graphql', …item.graphql }`, el resto tal cual.
    Todo el runner pasa de `RequestItem` a `HttpSend` (cambio de tipo; ninguna rama nueva). Cada
    entrada que recibe un item (`sendItem`, `runRequest`, los handlers de main) convierte una vez
    con `httpSendOf`; `dispatchItem` y `resolveRequest` reciben el `HttpSend` ya convertido, y
    `DispatchOverrides` pierde `method` y `body`.
    El `Accept` por defecto entra donde hoy entra el `Content-Type` por defecto del body, después
    de heredar cabeceras de carpetas y de correr los scripts, por la tabla de cabeceras por tipo de
    body: así gana cualquier `Accept` que el usuario puso.

- IPC: `request-send.ts` pasa a `request: sendableItemSchema`; la introspección
  (`packages/ipc/src/graphql/graphql-introspect.ts`) recibe el item GraphQL. La ventana de Request,
  que en esta fase solo hace HTTP, manda `{ kind: 'request', … }`.
- main de Request: `apps/sync/src/main/request/` envía con `httpSendOf`;
  `apps/sync/src/main/graphql/graphql.handlers.ts` introspecciona cualquier item enviable: lo
  convierte con `httpSendOf` y lo manda como `POST` con `INTROSPECTION_QUERY` de body GraphQL.
  La ventana todavía pide el esquema desde un request HTTP con body GraphQL (fase 4 lo quita).
- CLI: `run-targets.ts` corre los items `request` y `graphql` en el orden de la colección.
- La respuesta `application/graphql-response+json` se pinta como JSON (sufijo `+json`) y
  `graphqlErrors` se lee también con 4xx y 5xx: si hoy no es así, se arregla aquí.
- Tests node con un servidor HTTP real que ejecuta GraphQL con `graphql`: método, `Content-Type`,
  `Accept` por defecto y ganado por request, carpeta y script; variables resueltas del entorno;
  `operationName`; errores GraphQL con 200 y con 400 `application/graphql-response+json`; una
  corrida de la CLI con items HTTP y GraphQL mezclados.

**No hacer.** Ninguna interfaz. No quitar todavía `graphql` de los bodies HTTP (fase 4).

**Cierre.** `npm run ci:test -- packages/schema packages/runner packages/ipc apps/sync/tests/unit-node apps/cli`,
`npm run ci:check` sobre lo tocado, `npm run plans`.

### [x] Fase 2: La pestaña de un request GraphQL edita query, variables y esquema, y el resto de partes

**Objetivo.** Un item GraphQL abre su propia pestaña: query con su documentación,
selector de esquema, y las mismas partes de HTTP que le sirven.

```check
file apps/sync/src/renderer/features/requests/GraphqlItemKind.tsx
tested apps/sync/src/renderer/features/requests/GraphqlItemKind.tsx
contains apps/sync/src/renderer/app/SyncTabKinds.tsx "GraphqlItemKind"
contains apps/sync/src/renderer/features/requests/lib/request-section.ts "GRAPHQL_REQUEST_SECTIONS"
file packages/graphql-editor/src/components/source/SchemaSourcePicker.tsx
tested packages/graphql-editor/src/components/source/SchemaSourcePicker.tsx
exports @mandor/graphql-editor SchemaSourcePicker
file packages/graphql-editor/src/lib/schema-memo.ts
tested packages/graphql-editor/src/lib/schema-memo.ts
file packages/icons/src/graphql.tsx
contains packages/ui/src/styles/index.css "text-method-graphql"
contains packages/i18n/src/lang/es/requests.json "newGraphqlRequest"
```

**Cambios.**

- Glifo `graphql` (skill `iconography`; Codicons no tiene) en `packages/icons/authoring/`,
  `npm run icons`. Tono `text-method-graphql` de la rampa `pink` de Radix junto a los
  `text-method-*`, con su alias en el `@theme` de `index.css`, `npm run tokens`.
- `GraphqlItemKind.tsx`, montado en `SyncTabKinds.tsx` junto a `RequestItemKind`: glifo, `newLabel`
  `newGraphqlRequest` (es «Nuevo request GraphQL», en «New GraphQL request»), en el árbol y la
  pestaña el glifo `graphql` en su tono donde un HTTP lleva el método (como Postman), cuerpo, estado de borrador, y `dirty`, `save`, `release` y `examples` con las mismas
  funciones que `RequestItemKind`. Si esa lógica vive hoy dentro de `RequestItemKind.tsx`, sale a
  `lib/` de la feature y los dos tipos la declaran desde allí: nada se copia.
- El store de requests guarda `SendableItem`; lo que depende del tipo se elige por tabla.
- `request-section.ts`: `GRAPHQL_REQUEST_SECTIONS = ['doc', 'query', 'params', 'path', 'auth',
'headers', 'schema', 'scripts', 'settings']`, `query` por defecto, `path` solo con parámetros de
  ruta; `sectionsOf` y `openSectionOf` reciben el tipo. En GraphQL, `schema` es el esquema GraphQL
  (texto i18n propio), no el JSON Schema.
- Sección `query`: `GraphqlEditor` con la query y sus variables y `SchemaDocs`,
  como el body del plan 01. La barra de un request GraphQL no tiene control de método. Como en
  GraphiQL, la operación que se envía es la del cursor, sin selector. Como en Postman, la
  documentación arranca abierta con un vacío («Fetch schema», «Importar schema…») si no hay
  esquema y plegada en un riel si lo hay; la hora y el refresh van al pie. Variables plegables al
  pie del editor, abiertas si tienen texto; botón «Formatear» (`print(parse())`) sin atajo.
- `SchemaSourcePicker` (parte de `@mandor/graphql-editor`, la usará Realtime): «Introspección del
  servidor» (por defecto) con la hora de la última y «Actualizar»; los esquemas del workspace
  (`bridge.savedGraphqlSchemas.list`, pedida al abrir la lista); «Importar archivo…». Con uno
  guardado elegido: «Reemplazar desde archivo…», «Renombrar» (campo de renombrar, blanco) y
  «Borrar» (diálogo de confirmación sin glifo: los requests que lo usan dirán que ya no está). Su
  valor es el `schema` del item.
- `apps/sync/src/renderer/features/requests/hooks/useGraphqlItemSchema.ts` elige la fuente:
  guardado → `useSavedGraphqlSchema` (`savedGraphqlSchemas.read`); introspección →
  `useGraphqlSchema`, la caché como hoy, que entonces no lee ni pregunta nada. Un id
  que ya no existe → estado `graphql-schema-missing` con la acción «Usar introspección» (quita el
  `schema` del item).
- `schema-memo.ts`: un `GraphQLSchema` por fuente y versión (caché: `fetchedAt`; guardado: cada
  lectura), cuatro como mucho, compartidos por las pestañas de la ventana. Nada calcula un hash de
  un SDL por render.
- Tests jsdom de la pestaña, el selector (con el doble del puente) y la memoria de esquemas.

**No hacer.** Crear desde la interfaz y cambiar de tipo (fase 3). Quitar el body GraphQL (fase 4).

**Cierre.** `npm run ci:test -- packages/graphql-editor packages/icons packages/ui apps/sync/tests/unit-dom`,
`npm run ci:check` sobre lo tocado, `npm run plans`. Con `npm run dev:sync` y un item GraphQL
escrito a mano en el repo de pruebas: la pestaña abre en `query`, la documentación navega, se
envía, se importa un esquema y se usa; claro y oscuro.

### [x] Fase 3: Un request GraphQL se crea desde el (+), el lateral y la paleta, y cambia de tipo mientras no se guarda

**Objetivo.** El usuario elige HTTP o GraphQL al crear, y un request suelto cambia de tipo sin
perder lo que escribió.

```check
contains apps/sync/src/renderer/features/requests/components/strip/NewLooseRequestAction.tsx "GRAPHQL_REQUEST_ITEM_KIND"
contains apps/sync/src/renderer/features/requests/lib/loose-resource.ts "GRAPHQL_REQUEST_ITEM_KIND"
file apps/sync/src/renderer/features/requests/components/bar/RequestKindSwitch.tsx
tested apps/sync/src/renderer/features/requests/components/bar/RequestKindSwitch.tsx
contains apps/sync/src/renderer/features/requests/components/bar/RequestBreadcrumb.tsx "RequestKindSwitch"
```

**Cambios.**

- `NewLooseRequestAction.tsx`: el (+) abre un menú «Request HTTP» / «Request GraphQL». Su atajo de
  teclado sigue creando HTTP. La paleta gana «Nuevo request GraphQL» donde ya registra el de HTTP.
- El lateral: «Nuevo request GraphQL» sale solo del `newLabel` de la fase 2 (test que lo muestra).
- `loose-resource.ts` y `save-loose-request.ts`: el request suelto lleva su tipo y «Guardar en…»
  escribe el item con él.
- `RequestKindSwitch.tsx`, primero en `RequestBreadcrumb.tsx`: en un request suelto, el glifo del
  tipo es un `IconButton` con tooltip «Tipo de request» que abre el menú HTTP / GraphQL; en uno
  guardado, el glifo sin botón.
- Cambiar de tipo conserva el nombre que el usuario le dio (el de fábrica sigue al tipo: «Nuevo
  request» ↔ «Nuevo request GraphQL», con su número), url, parámetros de query y de ruta,
  cabeceras, auth, ajustes, scripts y descripción. Lo propio del tipo que se deja (HTTP: `method`, `body`, `bodySchema`;
  GraphQL: `graphql`, `schema`) queda apartado en el borrador, en memoria, y vuelve si se regresa
  al tipo. Lo apartado nunca llega a disco: «Guardar en…» escribe solo el tipo en curso.
- Tests jsdom: menú del (+), cambio de ida y vuelta sin pérdida, guardado de cada tipo, glifo sin
  botón en un guardado.

**No hacer.** Nada de la conversión de lo viejo (fase 4).

**Cierre.** `npm run ci:test -- apps/sync/tests/unit-dom`, `npm run ci:check` sobre lo tocado,
`npm run plans`. Con `npm run dev:sync`: crear de las tres formas, cambiar de tipo y volver,
guardar.

### [x] Fase 4: Un solo camino: lo guardado como body GraphQL se lee como request GraphQL y los formatos usan el tipo

**Objetivo.** No queda body GraphQL en HTTP; todo lo viejo se abre, se envía, se exporta y se
importa como request GraphQL, sin perder nada.

```check
file packages/schema/src/request/legacy-graphql-body.ts
tested packages/schema/src/request/legacy-graphql-body.ts
exports @mandor/schema sendableItemOf
exports @mandor/schema effectiveItemKind
contains packages/store-fs/src/collection/read-collection-tree.ts "effectiveItemKind"
absent packages/schema/src/request/request-body-type.ts "'graphql'"
absent apps/sync/src/renderer/features/requests/components/body/body-kinds.ts "bodyGraphql"
no-match apps/sync/src/renderer/features/requests/components/body /Graphql(Body|Editor)/
contains packages/interop-core/src/resource/storable-kind.ts "GRAPHQL_REQUEST_ITEM_KIND"
```

**Cambios.**

- `packages/schema/src/request/legacy-graphql-body.ts`, el único sitio que convierte:

    ```ts
    /** El tipo con que se lee un item: un request con body GraphQL por POST es `graphql`. */
    export function effectiveItemKind(
        kind: string,
        body: Readonly<Record<string, unknown>>,
    ): string;
    /** El item tipado; `undefined` si su tipo no es de request o su contenido no valida. */
    export function sendableItemOf(
        kind: string,
        body: Readonly<Record<string, unknown>>,
    ): SendableItem | undefined;
    ```

    `request` con body `graphql` y método `POST` (sin distinguir mayúsculas) → item `graphql` con
    los campos HTTP que comparte y `graphql` sacado del body. Con otro método → item `request` con
    body `{ type: 'json', content }`, donde `content` es el payload que hoy se envía:
    `{ "query": …, "operationName": …, "variables": … }`, con query y nombre por `JSON.stringify` y
    el texto de las variables injertado tal cual como valor de su clave
    (es JSON con plantillas `{{var}}`; es el único injerto de texto que permite el hito). Sin
    variables, sin la clave. Cualquier otro item, por su tipo.

- Todo lector que tipa un item del disco pasa por aquí: el árbol (`read-collection-tree.ts` toma
  `effectiveItemKind` para el tipo y la marca), la carga de la ventana, el runner y la CLI, el MCP
  (`get_item`, `list_items`, `send_request`), el export de interop y los snippets. Se encuentran
  buscando quién valida un cuerpo con `requestItemSchema`; cada uno con un test sobre un archivo
  viejo.
- Lo convertido es la versión «guardada» de la pestaña: abrir no la marca como cambiada.
- Primera escritura de un item convertido (`packages/store-fs/src/collection/item-text-with.ts`):
  cambia `kind`, escribe `graphql` (y `schema` si hay), borra `method` y `body`; cualquier otra
  clave queda como estaba, `bodySchema` incluida (el tipo GraphQL no la lee y el escritor en su
  sitio la conserva). Test sobre el texto entero del archivo antes y después, con comentarios.
- Equivalencia, con test: el item viejo y el convertido, enviados por el runner a un servidor real,
  llegan con el mismo método y el mismo body JSON (comparado ya parseado).
- HTTP pierde `graphql`: `REQUEST_BODY_TYPES` y `requestBodySchema` en `@mandor/schema`;
  `EMPTY_BODIES`, `BODY_TYPE_KEYS` y `BODY_TYPE_GROUPS` en `body-kinds.ts`; el texto `bodyGraphql`;
  el montaje de `GraphqlEditor` en el body. Toda tabla de `@mandor/schema` por tipo de body pierde
  `graphql`; las del runner, por `SendableBody['type']`, lo conservan.
- Interop, sin tocar el IR: `interop-core` lleva una operación HTTP del IR con body GraphQL por
  POST a un item `graphql` (y por otro método, al body JSON de arriba, con la misma función), y un
  item `graphql` a una operación POST con body GraphQL. Tests de ida y vuelta con fixtures de
  Postman, Insomnia, Bruno (`.bru`) y OpenCollection.
- Bundle de Mandor: al importar, el `schema` de cada item sigue al id nuevo que recibió su esquema
  (plan 01, fase 3).

**No hacer.** Ningún cambio en la forma del IR ni en los exportadores de cada formato. Los
exportadores y los importadores solo cambian de tipo (`SendableBody`, `HttpSend`) y filtran con
`isSentOverHttp`; leen con `parseHttpSend`. Eso es plomería de tipos, no un cambio de formato.

**Cierre.** `npm run ci:test -- packages/schema packages/store-fs packages/runner packages/interop-core packages/interop-formats apps/sync apps/cli`,
`npm run ci:check` sobre lo tocado, `npm run plans`. Con `npm run dev:sync` sobre un repo con un
request viejo de body GraphQL: abre como GraphQL sin marca de cambio; al guardar, el diff del
archivo es solo `kind`, `graphql`, `method` y `body`.

### [x] Fase 5: Snippets, historial, paleta, CLI y MCP conocen el request GraphQL

**Objetivo.** Todo lo que rodea a un request trata bien al GraphQL: lo que se copia es lo que se
envía, el historial lo nombra y un agente lo crea.

```check
contains apps/sync/src/main/codegen/codegen.handlers.ts "httpSendOf"
contains apps/sync/src/main/codegen/snippet-request-of.ts "bodyAccept"
contains packages/schema/src/history/history-entry-schema.ts "operationName"
contains packages/schema/src/history/history-summary.ts "historyGraphqlSchema"
matches apps/cli/src/mcp /create_graphql_request/
matches apps/cli/src/mcp /update_graphql_request/
contains apps/cli/skill/mandor/SKILL.md "create_graphql_request"
```

**Cambios.**

- Snippets: `codegen.handlers.ts` ya parte de `httpSendOf` (POST y JSON); `snippet-request-of.ts`
  añade el `Accept` que el body implica (`bodyAccept`), si el usuario no escribió uno, igual que
  el envío.
- Historial: la entrada gana `request.graphql?: { operationName?: string }` (objeto estricto,
  opcional), escrito al enviar un GraphQL; el resumen lo lleva; la fila pinta el glifo `graphql` en su tono y el
  nombre de la operación junto a la url. Las entradas viejas se leen como hoy. Se mira en el código
  publicado qué hace la 0.1.x con una entrada que no valida (saltarla o borrarla) y se dice en el
  commit; si la borraría, se para y se pregunta.
- MCP: `create_graphql_request` y `update_graphql_request`, con la forma y las validaciones de
  `create_request` y `update_request` (nombre, colección, url, cabeceras, auth, query, variables,
  operación, esquema); `get_item` y `list_items` devuelven el tipo y sus campos; `send_request` y
  `run_collection` ya envían por el runner.
- Skill `apps/cli/skill/mandor/SKILL.md`: la forma del archivo `kind: graphql` y las dos
  herramientas nuevas.
- Paleta: no lista items; el comando «Nuevo request GraphQL» (fase 3) lleva el glifo `graphql`.

**No hacer.** Nada de Realtime.

**Cierre.** `npm run ci:test -- packages/schema apps/sync apps/cli`, `npm run ci:check` sobre lo
tocado, `npm run plans`.

### [x] Fase 6: Un e2e recorre el request GraphQL de punta a punta

**Objetivo.** Lo de las fases anteriores se prueba en la app empaquetada contra un servidor
GraphQL real.

```check
file apps/sync/tests/e2e/graphql-request.spec.ts
contains apps/sync/tests/e2e/graphql-request.spec.ts "application/graphql-response+json"
```

**Cambios.** `apps/sync/tests/e2e/graphql-request.spec.ts`, con un servidor HTTP local que ejecuta
GraphQL con `graphql` y anota lo que recibe, montado como los servidores de los e2e de hoy:

- Crear desde el (+), escribir la url, pedir el esquema, escribir la query con sugerencias, enviar:
  la respuesta se ve y el servidor recibió POST, JSON y el `Accept` por defecto.
- Una query con error GraphQL: la respuesta muestra los errores.
- Guardar en una colección; importar un esquema `.graphql` (diálogo doblado como en los e2e de
  importación) y usarlo; el archivo del item en disco tiene la forma nueva.
- Un repo con un request viejo de body GraphQL: abre como GraphQL y, al guardar, el archivo cambia
  solo lo que la fase 4 dice.
- Cambiar de tipo un request suelto y volver; la fila del historial lleva el glifo GraphQL y la operación.

**No hacer.** Ninguna prueba de Realtime.

**Cierre.** `npm run ci:e2e -- graphql`, `npm run ci:verify` (cierre del plan), `npm run plans`.

## Evaluación

Para quien evalúa este plan, además del README del hito:

- **Primero la conversión y la primera escritura** (prioridad 1): leer `legacy-graphql-body.ts` y
  todos sus llamadores; comprobar que ningún lector se saltó la conversión (buscar validaciones con
  `requestItemSchema` fuera de ella); el diff de un archivo viejo al guardarlo; que abrir no
  escribe; que una clave desconocida sobrevive; la prueba de equivalencia del cable.
- **El cable**: precedencia del `Accept` (request, carpeta, script, por defecto); `Content-Type`;
  POST siempre; `graphqlErrors` con 4xx.
- **Un solo camino**: `httpSendOf` se llama una vez por envío y nada aguas abajo pregunta el tipo;
  no quedan `graphql` en los bodies HTTP de `@mandor/schema`.
- **Borrador**: lo apartado al cambiar de tipo nunca llega a disco ni al IPC.
- **MCP y skill**: las herramientas validan como las de HTTP; la skill describe el archivo real.
- **Interfaz**: el selector de esquema con un esquema borrado; nada deshabilitado; teclado del
  menú del (+) y del cambio de tipo.

## Deudas

Ninguna todavía.
