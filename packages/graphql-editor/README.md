# `@mandor/graphql-editor`

El editor de una operación GraphQL: la query y sus variables, la documentación del esquema al lado y lo que se sabe del esquema contra el que se comprueba. Trabaja sobre un `GraphqlBlock` de `@mandor/schema` y no sabe qué lo guarda: Request lo monta en el body de un request. Cómo se pide el esquema es de cada app; entra al editor como dato.

## Arquitectura

```mermaid
flowchart LR
  App["app: bloque, esquema y onChange"] --> Editor["GraphqlEditor: contexto"]
  Editor --> Split["GraphqlDocsSplit"]
  Editor --> Rail["GraphqlRail: la barra de botones, de alto completo"]
  Split --> Docs["SchemaDocs: lector, vacío y pie con el estado"]
  Split --> Editors["GraphqlQueryEditors: query y variables plegables"]
  Graphql["@mandor/graphql: operaciones, diagnósticos, sugerencias, formato"] --> Editor
```

`GraphqlEditor` construye el esquema una vez por cambio y lo pone en un contexto con el bloque y `onChange`. Cada parte escrita dentro lo lee con `useGraphqlEditor()` y devuelve el bloque siguiente; una parte fuera de un editor lanza al renderizar. La operación que corre es la del cursor, como en GraphiQL (`followCaret`); cambiar la query borra el nombre de operación que ya no existe en el documento (`withGraphqlQuery`).

La documentación arranca como Postman: abierta, con su estado vacío, donde aún no hay esquema; plegada donde lo hay. La primera respuesta sobre el esquema lo decide una vez; después decide la persona. Se abre y se pliega con un botón de la barra (`GraphqlRail`), que es la barra de botones de todo editor y queda al lado de la query, de sus variables y de la documentación; ésta se abre del lado contrario a la barra, sea cual sea, sin volver a montar la query.

## Uso

La app escribe el árbol que quiere ver:

```tsx
<GraphqlEditor block={block} modelKey={id} onChange={save} schema={schema}>
    <GraphqlDocsSplit>
        <GraphqlDocsHalf>
            <SchemaDocs>
                <SchemaImportButton onChoose={choose} workspaceId={workspaceId} />
            </SchemaDocs>
        </GraphqlDocsHalf>
        <SplitHalf>
            <GraphqlQueryEditors variables={variables} />
        </SplitHalf>
    </GraphqlDocsSplit>
    <GraphqlRail>{/* lo que la app pone primero: su envío */}</GraphqlRail>
</GraphqlEditor>
```

- `schema` es un `GraphqlSchemaAsk`: lo guardado del esquema (`facts`) y cómo pedirlo otra vez (`refresh`). `facts` conserva su identidad mientras no cambie: el editor reconstruye el esquema solo entonces.
- Lo escrito dentro de `SchemaDocs` son las otras vías a un esquema que tiene la app; se pintan en el estado vacío, junto a «Fetch schema».
- `modelKey` nombra los modelos del editor de código: cada bloque guarda su texto y su historial de deshacer.
- Los textos viven en el namespace `graphql` de `@mandor/i18n`.
