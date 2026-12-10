# `@mandor/graphql-editor`

El editor de una operación GraphQL: la query y sus variables, la operación que corre y lo que se sabe del esquema contra el que se comprueba. Trabaja sobre un `GraphqlBlock` de `@mandor/schema` y no sabe qué lo guarda: Request lo monta en el body de un request. Cómo se pide el esquema es de cada app; entra al editor como dato.

## Arquitectura

```mermaid
flowchart LR
  App["app: bloque, esquema y onChange"] --> Editor["GraphqlEditor: contexto"]
  Editor --> Header["GraphqlEditorHeader"]
  Header --> Operation["OperationSelect"]
  Header --> Status["GraphqlSchemaStatus"]
  Editor --> Syntax["GraphqlSyntaxNotice"]
  Editor --> Editors["GraphqlQueryEditors: query y variables"]
  Graphql["@mandor/graphql: operaciones, diagnósticos, sugerencias"] --> Editor
```

`GraphqlEditor` parsea la query y construye el esquema una vez por cambio, y los pone en un contexto con el bloque y `onChange`. Cada parte escrita dentro lo lee con `useGraphqlEditor()` y devuelve el bloque siguiente; una parte fuera de un editor lanza al renderizar. Cambiar la query borra el nombre de operación que ya no existe en el documento (`withGraphqlQuery`).

## Uso

La app escribe el árbol que quiere ver:

```tsx
<GraphqlEditor block={block} modelKey={id} onChange={save} schema={schema}>
    <GraphqlEditorHeader>
        <OperationSelect />
        <GraphqlSchemaStatus />
    </GraphqlEditorHeader>
    <GraphqlSyntaxNotice />
    <GraphqlQueryEditors variables={variables} />
</GraphqlEditor>
```

- `schema` es un `GraphqlSchemaAsk`: lo guardado del esquema (`facts`) y cómo pedirlo otra vez (`refresh`). `facts` conserva su identidad mientras no cambie: el editor reconstruye el esquema solo entonces.
- `modelKey` nombra los modelos del editor de código: cada bloque guarda su texto y su historial de deshacer.
- Los textos viven en el namespace `graphql` de `@mandor/i18n`.
