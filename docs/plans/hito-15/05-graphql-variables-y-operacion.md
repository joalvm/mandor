# Plan 05 — GraphQL revisa las variables contra la operación y dice cuál corre

## Contexto

- **Las variables no se revisan contra la operación.** El editor de variables
  (`packages/graphql-editor/src/components/editor/GraphqlVariablesHalf.tsx`) es un `CodeEditor`
  `jsonc` sin esquema: una variable obligatoria que falta, una mal escrita o una con el tipo
  equivocado se descubren cuando el servidor contesta el error. GraphiQL las marca al escribir.
  Nada en `packages/` lee las definiciones de variables de la operación.
- **Con varias operaciones en el documento no se ve cuál corre.** Corre la del cursor
  (`packages/graphql-editor/src/lib/follow-caret.ts`, como GraphiQL), pero el botón de enviar
  dice solo «Send» (`apps/sync/src/renderer/features/requests/components/bar/RequestBar.tsx`;
  en Realtime, `GraphqlOperationHalf.tsx` y `OperationPanel.tsx`). Quien deja el cursor en un
  fragmento o vuelve a la pestaña no sabe qué va a salir.
- **Las variables plegadas no dicen si hay algo escrito.** `VariablesFolded`
  (`packages/graphql-editor/src/components/editor/GraphqlQueryEditors.tsx`) pinta solo
  «Variables».

Lo que la auditoría pedía y ya existe, comprobado: el origen y la hora del schema
(`graphql.json`: `schemaOf`, `schemaSaved`; `SchemaSourceStatus.tsx`) y conservar el schema
anterior cuando un refresco falla (`useIntrospectedSchema.ts`: «A failed ask leaves the schema
that was kept»).

## Decisiones base

- **Se sigue a GraphiQL.** Variables revisadas con el esquema JSON que da
  `graphql-language-service`; la operación que corre es la del cursor. No hay fijar operación,
  ni constructor de queries.
- **Sin schema del servidor también se revisa lo que el documento dice.** Los nombres
  declarados y cuáles son obligatorios salen del propio documento. Los tipos solo con schema.
- **Un problema en las variables no impide enviar.** Se marca en el editor; el botón sigue
  encendido.
- **El nombre de la operación se muestra solo si hay más de una.** Con una sola no aporta y
  ocupa.
- **El contador de variables plegadas es una desviación menor de GraphiQL**, pedida por la
  auditoría y aceptada por el dueño (2026-12-13). Es la fase 3.

## No entra aquí

- Insertar campos desde la documentación o construir la query con casillas: decisión cerrada
  (editor y documentación al estilo GraphiQL).
- Fijar una operación o marcar la respuesta como vieja: GraphiQL no lo hace.
- Comparar dos versiones del schema o revisar las operaciones guardadas contra él: va a
  `docs/specs/pendiente.md`.
- Códigos de error de GraphQL: plan 04.

## Librerías antes que código

| Pieza                             | Candidata                                                                       | Decisión                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Esquema JSON de las variables     | `graphql-language-service` 6.0.1 (`collectVariables`, `getVariablesJSONSchema`) | Se usa. Ya es dependencia de `@mandor/graphql`; las dos funciones están en su `index.d.ts` |
| Revisar el JSON contra el esquema | `@mandor/validate` vía `schemaLint` del `CodeEditor`                            | Se usa: es el camino del payload de Realtime                                               |
| Contar claves escritas            | `jsonc-parser` 3.3.1 (ya en `@mandor/graphql`)                                  | Se usa                                                                                     |

El plan no añade dependencias.

## Las dos apps

| Pieza                                   | Dónde vive                | Quién la usa                                                      |
| --------------------------------------- | ------------------------- | ----------------------------------------------------------------- |
| `variablesSchemaOf`, `writtenVariables` | `packages/graphql`        | Las dos apps                                                      |
| Revisión y contador en el editor        | `packages/graphql-editor` | Las dos apps                                                      |
| `GraphqlRunName`                        | `packages/graphql-editor` | Las dos apps, cada una junto a su botón de enviar, en el mismo PR |

## Criterios de entrada

Ningún paquete nuevo. Cada pieza nace con los dos consumidores.

### [x] Fase 1: `@mandor/graphql` da el esquema JSON de las variables de la operación

**Objetivo.** Dado el documento, la operación que corre y el schema (o ninguno), sale el esquema
JSON que sus variables deben cumplir.

```check
file packages/graphql/src/editor/variables-schema-of.ts
tested packages/graphql/src/editor/variables-schema-of.ts
exports @mandor/graphql variablesSchemaOf
```

**Cambios.**

- `packages/graphql/src/editor/variables-schema-of.ts` (nuevo):
  `variablesSchemaOf(query: string, chosen: string | undefined, schema: GraphQLSchema | null): string | null`.
  Devuelve el texto de un JSON Schema de objeto, o `null` si el documento no se lee o la
  operación no declara variables.
    - Con schema: `getVariablesJSONSchema(collectVariables(schema, ast))`, limitado a las
      variables de la operación que corre (la regla de `runOperationName`).
    - Sin schema: del AST de la operación, `properties` con cada nombre declarado (sin tipo) y
      `required` con las no nulas sin valor por defecto.
    - En los dos casos `additionalProperties: false`: una variable que la operación no declara
      se marca.
- `packages/graphql/src/index.ts`: exportar.
- `packages/graphql/tests/editor/variables-schema-of.test.ts` (nuevo): escalares, listas, input
  anidado, enum, no nulo con y sin valor por defecto; varias operaciones (solo las variables de
  la elegida); sin schema; documento roto; operación sin variables; variable de un tipo que el
  schema no conoce (sale sin tipo, no lanza).

**No hacer.** Validar aquí el JSON: eso es del editor.

**Cierre.** `npm run ci:test -- packages/graphql/tests/editor` y
`npm run ci:check -- packages/graphql`.

### [x] Fase 2: El editor de variables marca lo que la operación no acepta

**Objetivo.** Al escribir, una variable que falta, sobra o tiene el tipo equivocado se subraya
con su mensaje, en las dos apps. `{{var}}` dentro de un valor no se marca.

```check
contains packages/graphql-editor/src/components/editor/GraphqlVariablesHalf.tsx "schemaLint"
contains packages/graphql-editor/src/components/editor/GraphqlVariablesHalf.tsx "variablesSchemaOf"
matches packages/graphql-editor/tests /variablesSchemaOf|schemaLint/
```

**Cambios.**

- `GraphqlVariablesHalf.tsx`: las opciones del `CodeEditor` ganan `schemaLint` (forma en
  `packages/ui/src/editor/editor-options.ts`; se monta como en el editor de payload de
  Realtime). El esquema sale de
  `variablesSchemaOf(block.query, block.operationName, view.schema)`, memorizado por esas tres
  entradas: el editor compara las opciones por identidad.
- Un valor escrito como plantilla (`"{{id}}"`, o `{{id}}` sin comillas donde se espera un
  número) no se marca: el camino de `schemaLint` ya enmascara plantillas
  (`maskedTemplates` de `@mandor/validate`); se añade el caso al test.
- Tests en `packages/graphql-editor/tests/`: falta obligatoria → marca; sobra → marca; tipo
  equivocado con schema → marca; plantilla → sin marca; al mover el cursor a otra operación
  cambian las marcas; sin operación con variables → sin marcas. El test espera a que el
  comprobador cargue (ayudante de `tests/unit-dom/support/`, plan 12, o el que ya use el
  paquete).

**No hacer.** Apagar el botón de enviar ni poner el campo en rojo. Autocompletar variables.

**Cierre.** `npm run ci:test -- packages/graphql-editor/tests` y
`npm run ci:check -- packages/graphql-editor`. Con `npm run dev:sync` y `npm run dev:async`:
operación con `$id: ID!`, variables `{}` → marca «falta `id`».

### [ ] Fase 3: Las variables plegadas dicen cuántas hay escritas

**Objetivo.** La banda plegada muestra el número de variables escritas, o nada si no hay.

```check
file packages/graphql/src/editor/written-variables.ts
tested packages/graphql/src/editor/written-variables.ts
exports @mandor/graphql writtenVariables
contains packages/graphql-editor/src/components/editor/GraphqlQueryEditors.tsx "writtenVariables"
contains packages/i18n/src/lang/en/graphql.json "variablesCount"
contains packages/i18n/src/lang/es/graphql.json "variablesCount"
```

**Cambios.**

- `packages/graphql/src/editor/written-variables.ts` (nuevo): `writtenVariables(text): number`,
  claves de primer nivel del objeto JSON (con `jsonc-parser`, tolerante a comentarios y a
  texto a medio escribir); 0 si no es un objeto.
- `GraphqlQueryEditors.tsx`, `VariablesFolded`: con más de cero, el título es `variablesCount`.
- `packages/i18n/src/lang/{en,es}/graphql.json`: `variablesCount` («Variables ({{count}})»).
  `npm run i18n`.
- Tests: `packages/graphql/tests/editor/written-variables.test.ts` y un test de la banda.

**No hacer.** Marcar errores en la banda plegada.

**Cierre.** `npm run ci:test -- packages/graphql/tests/editor packages/graphql-editor/tests` y
`npm run ci:check -- packages/graphql packages/graphql-editor packages/i18n`.

### [ ] Fase 4: Junto a enviar se lee qué operación corre

**Objetivo.** Con más de una operación en el documento, el nombre de la que va a salir se lee
al lado del botón de enviar, en las dos apps.

```check
file packages/graphql-editor/src/components/editor/GraphqlRunName.tsx
tested packages/graphql-editor/src/components/editor/GraphqlRunName.tsx
exports @mandor/graphql-editor GraphqlRunName
matches apps/sync/src/renderer/features/requests /GraphqlRunName/
matches apps/async/src/renderer /GraphqlRunName/
contains packages/i18n/src/lang/en/graphql.json "runs"
```

**Cambios.**

- `packages/graphql-editor/src/components/editor/GraphqlRunName.tsx` (nuevo): props
  `{ query: string; operationName: string | undefined }`, sin contexto. Con menos de dos
  operaciones (`operationsOf`) no pinta nada. Con dos o más pinta el nombre que da
  `runOperationName`, o el texto de anónima, en una línea con elipsis, tono secundario,
  `data-part="graphql-run-name"`. Nombre accesible con `runs` («Runs {{name}}» / «Corre
  {{name}}»).
- `packages/graphql-editor/src/index.ts`: exportar.
- Request: se monta junto a `SendButton` en `RequestBar.tsx` cuando el cuerpo es GraphQL (el
  padre que conoce el cuerpo lo pasa como hijo; nada de props que pintan).
- Realtime: junto al botón que llama `sendOperation` en `GraphqlOperationHalf.tsx` y en
  `OperationPanel.tsx`.
- `packages/i18n/src/lang/{en,es}/graphql.json`: `runs`. `npm run i18n`.
- Tests: del componente (una operación → nada; dos → nombre; anónima elegida; documento roto →
  nada) y uno por app que lo encuentre por nombre accesible.

**No hacer.** Menú para elegir operación: se elige con el cursor.

**Cierre.** `npm run ci:test -- packages/graphql-editor/tests apps/sync/tests/unit-dom apps/async/tests/unit-dom`
y `npm run ci:check -- packages/graphql-editor apps/sync/src/renderer apps/async/src/renderer packages/i18n`.
Con cada app: documento con `query A` y `mutation B`, mover el cursor: el nombre cambia.

### [ ] Fase 5: Las dos apps lo prueban de punta a punta y la spec lo dice

**Objetivo.** Un e2e por app cubre variables marcadas y nombre de operación; la spec lo recoge.

```check
file apps/sync/tests/e2e/graphql-variables.spec.ts
matches apps/async/tests/e2e/graphql-connection.spec.ts /graphql-run-name/
contains docs/specs/mandor.md "variables contra la operación"
```

**Cambios.**

- `apps/sync/tests/e2e/graphql-variables.spec.ts` (nuevo): documento con dos operaciones;
  variables vacías → marca visible; se envía igual y el servidor de prueba recibe el
  `operationName` que el botón decía.
- `apps/async/tests/e2e/graphql-connection.spec.ts`: un caso que lee `graphql-run-name` y envía.
- `docs/specs/mandor.md`, sección de GraphQL (fila «GraphQL» de la tabla de diferencias o el
  apartado del producto): «El editor revisa las variables contra la operación que corre y
  nombra la operación junto a enviar».

**No hacer.** Capturas nuevas para la web.

**Cierre.** `npm run ci:e2e -- sync/tests/e2e/graphql-variables async/tests/e2e/graphql-connection`
y `npm run ci:verify`.

## Deudas

Ninguna todavía.
