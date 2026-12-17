# Plan 07 — Importar no pierde nada: ids repetidos se rechazan, lo editado no se poda y un rename no duplica

## Contexto

Cuatro maneras en que una importación pierde o duplica trabajo sin decirlo. Las dos primeras
salen de la auditoría del producto (C7 y C8; tabla en el [README](README.md)); las otras dos, de leer
`import-plan.ts` con el flujo de CI en mente: un contrato OpenAPI que se reimporta en cada
despliegue.

- **Dos entradas con el mismo id se pisan.**
  `packages/schema/src/bundle/workspace-document-schema.ts:99–120` (`sharedFields`) acepta dos
  entornos, dos conexiones, dos schemas GraphQL o dos docs con el mismo id o nombre. Al escribir,
  el segundo cae sobre el archivo del primero. El archivo era válido y la mitad se perdió.
- **El archivo de workspace dice cosas que la importación no hace.**
    - `packages/interop-formats/src/mandor/import/collection-resources.ts:21`: con `item.tags`
      vacío, `fields` es `item.body` tal cual, y una clave `tags` escrita dentro del `body` entra
      como las etiquetas del item. Con `item.tags` lleno, la pisa. Dos reglas para un campo.
    - `packages/interop-formats/src/mandor/import/workspace-resources.ts:96`: la vista previa
      nombra un doc por `doc.title`. En disco el título es el del front matter del texto, o el
      nombre del archivo (`packages/store-fs/src/doc/doc-parts.ts:47`, `titleOfDoc`). La vista
      previa promete un nombre que la app no enseña después.
    - `docs/specs/mandor.md:155` habla del archivo de workspace «versión 2»; el formato es el 1.
      El ejemplo de `apps/cli/skill/mandor/references/workspace-file.md:98–102` trae un `title`
      que no llega a ningún lado.
- **`--prune` borra lo que una persona editó.**
  `packages/interop-core/src/plan/import-plan.ts:102–118` (`removalsOf`) no mira si el item
  cambió desde la importación, y `apps/cli/src/import/import-command.ts:29–39` marca toda baja
  con `--prune`. Una actualización sí se protege (`drifted`, línea 145); una baja no. En la app
  no pasa: la baja empieza sin marcar y la marca una persona.
- **Renombrar una operación la duplica.** Un item importado de OpenAPI se reconoce por su ruta,
  que sale de su nombre (`packages/interop-formats/src/openapi/import/route-of.ts:8–13`,
  `operation-name.ts:13–20`). Cambiar el `summary` de una operación, o renombrar el item en
  Mandor, rompe el enlace: la siguiente importación da una alta y una baja. Los scripts y tests
  que el equipo puso en el item viejo se quedan en un item huérfano, y con `--prune` se borran.

## Decisiones base

- **Un id repetido se rechaza al leer, con el id en el mensaje.** Comparando sin distinguir
  mayúsculas: el id es un nombre de archivo, y en Windows y macOS `Staging` y `staging` son el
  mismo. No es un aviso: es el único caso donde aceptar es perder datos.
- **La regla entra en el contrato publicado como revisión de parche, `1.1.1`.** El JSON Schema no
  puede decir «único por campo», así que cambia la descripción y entran casos de conformidad
  inválidos. Las revisiones `1.0.0` y `1.1.0` están congeladas y no se tocan; `formatVersion`
  sigue en 1.
- **Las etiquetas de un item son las de `item.tags`.** Una clave `tags` dentro de `body` no es de
  nadie y no pasa.
- **La vista previa nombra un doc como lo nombrará la app.** El `title` del archivo se sigue
  aceptando (el contrato publicado lo admite) y no se usa.
- **Una baja de algo editado no se poda.** La misma regla que ya protege una actualización.
  `--prune` deja fuera lo editado y lo informa con el motivo que ya existe, `edited`.
- **Un item importado se reconoce por una clave estable del documento**, y la ruta queda de
  respaldo. Para OpenAPI: `operationId`, y sin él `MÉTODO ruta`. La clave gana a la ruta: si el
  item se renombró o se movió en Mandor, la importación lo actualiza donde está. Los items
  importados antes de este cambio no tienen clave y siguen por ruta; la ganan en su siguiente
  importación.

## No entra aquí

- `mandor import --check` (fallar en CI cuando el documento cambió y nadie lo reimportó). El plan
  de importación no distingue hoy «igual que la última vez» de «actualización» para carpetas, docs
  y niveles, que no guardan origen. Un chequeo que falla siempre, o pasa en falso, es peor que
  ninguno. Queda en [`pendiente.md`](../../specs/pendiente.md) §5.
- Clave estable para AsyncAPI: sus mensajes y operaciones ya se nombran por su id, que en la
  versión 3 es la clave del documento.
- Fusionar campo a campo lo editado con lo que trae el documento. La regla sigue siendo: lo
  editado se queda fuera, y la persona decide.
- Parches u overlays sobre un contrato importado.

## Librerías antes que código

| Pieza                  | Candidata          | Decisión                                          |
| ---------------------- | ------------------ | ------------------------------------------------- |
| Unicidad en el esquema | zod (ya instalada) | `superRefine` sobre el documento; sin dependencia |
| Clave de una operación | ninguna            | Dos campos que el parser de OpenAPI ya entrega    |

El plan no añade dependencias.

## Las dos apps

| Pieza                         | Dónde vive                                     | Quién la usa            |
| ----------------------------- | ---------------------------------------------- | ----------------------- |
| Unicidad de ids               | `packages/schema/src/bundle/`                  | Las dos apps, CLI y MCP |
| Lectura del archivo propio    | `packages/interop-formats/src/mandor/import/`  | Las dos apps, CLI y MCP |
| Plan de importación           | `packages/interop-core/src/plan/`              | Las dos apps, CLI y MCP |
| Clave de operación de OpenAPI | `packages/interop-formats/src/openapi/import/` | Request, CLI y MCP      |
| `--prune`                     | `apps/cli/src/import/`                         | CLI y MCP               |

OpenAPI es de Request: fila de formatos de la tabla de apps de
[`mandor.md`](../../specs/mandor.md).

## Criterios de entrada

Un archivo nuevo en `schema` (`unique-ids.ts`), consumido por los dos esquemas de documento.
Ningún paquete ni dependencia nueva.

### [x] Fase 1: Un archivo con ids repetidos no entra

**Objetivo.** Importar o validar un archivo de workspace con dos entradas del mismo id falla y
nombra el id, en las apps, en `mandor validate` y en `mandor import`.

```check
file packages/schema/src/bundle/unique-ids.ts
tested packages/schema/src/bundle/unique-ids.ts
contains packages/schema/src/bundle/bundle-format.ts "'1.1.1'"
file packages/interop-formats/contract/workspace/1.1.1/conformance/invalid/environment-id-repeated.mandor.yaml
file packages/interop-formats/contract/workspace/1.1.1/conformance/invalid/doc-name-repeated.mandor.yaml
```

**Cambios.**

- `packages/schema/src/bundle/unique-ids.ts` (nuevo):
  `refuseRepeatedIds(document, context: z.RefinementCtx): void`. Recorre cuatro listas con una
  tabla tipada (`environments` por `id`, `connections` por `id`, `graphqlSchemas` por `id`, `docs`
  por `name`), compara con `toLowerCase()` y, por cada repetido, añade un issue con `path` hasta
  la segunda aparición y el mensaje `"<valor>" is used by two <lista>`. Una lista ausente no se
  mira.
- `packages/schema/src/bundle/workspace-document-schema.ts`: los dos esquemas de documento (el
  de Request y el de Realtime) terminan en `.superRefine(refuseRepeatedIds)`. Si el esquema se
  usa después con `.extend` o dentro de una unión discriminada, el refinamiento se aplica en el
  esquema final que se exporta, no en `sharedFields`.
- `packages/schema/src/bundle/bundle-format.ts:13`: `WORKSPACE_CONTRACT_REVISION = '1.1.1'`.
  `PUBLISHED_CONTRACT_REVISIONS` no cambia.
- Contrato: la descripción del documento (donde `workspace-json-schema` arma el texto de las
  cuatro listas) dice que el id es único sin distinguir mayúsculas. Cuatro casos inválidos en
  `conformance/invalid/`: `environment-id-repeated`, `connection-id-repeated`,
  `graphql-schema-id-repeated`, `doc-name-repeated` (este con `Notes.md` y `notes.md`). Entrada en
  el `CHANGELOG.md` de la revisión. Después, `npm run contract`, que escribe la carpeta `1.1.1` y
  sus sumas. El procedimiento está en `docs/specs/mandor.md` §Formato publicado.
- Tests: `packages/schema/tests/bundle/unique-ids.test.ts` (cada lista; distinta caja; tres
  repetidos dan dos issues; listas sin repetidos pasan) y un caso en
  `workspace-document-schema.test.ts` por app. `conformance.test.ts` recoge los casos nuevos solo.
  Un caso en `apps/cli/tests/unit-node/validate/` con el mensaje que ve la persona.
- `docs/specs/mandor.md` §Formato publicado: la regla y la revisión.

**No hacer.** No tocar las carpetas `1.0.0` ni `1.1.0`. No añadir unicidad a nombres de
colección, carpeta o item: ahí la importación ya resuelve el choque con otro nombre.

**Cierre.** `npm run ci:test -- packages/schema/tests/bundle packages/interop-formats/tests/mandor/contract apps/cli/tests/unit-node/validate`.

### [x] Fase 2: El archivo de workspace hace lo que dice

**Objetivo.** Las etiquetas de un item salen de un solo campo, la vista previa nombra un doc como
quedará, y la documentación describe el formato que existe.

```check
contains packages/interop-formats/src/mandor/import/collection-resources.ts "function bodyWithoutTags("
contains packages/store-fs/src/import/build-import-plan.ts "titleOfDoc("
absent docs/specs/mandor.md "versión 2 se lee"
contains packages/store-fs/tests/import/build-import-plan.test.ts "names a doc as the app will"
```

**Cambios.**

- `packages/interop-formats/src/mandor/import/collection-resources.ts`: función
  `bodyWithoutTags(body)` que devuelve el `body` sin su clave `tags`. `itemOf` arma `fields` con
  ella: sin etiquetas, `bodyWithoutTags(item.body)`; con ellas,
  `{ ...bodyWithoutTags(item.body), tags: item.tags }`.
- `packages/store-fs/src/import/build-import-plan.ts`: antes de devolver, las entradas cuyo
  `place` es `'doc'` y traen `resource` toman
  `name: titleOfDoc(String(resource.fields['text']), entry.route)`, en la entrada y en su
  `resource`. Función de módulo `docsNamedAsStored(plan)`, aplicada sobre el plan ya recortado.
- `docs/specs/mandor.md:155`: «versión 2» pasa a «formato 1» y la frase dice de dónde sale el
  título de un doc.
- `apps/cli/skill/mandor/references/workspace-file.md:98–102`: el ejemplo pierde la clave `title`
  y su `text` empieza con front matter (`---`, `title: Shop`, `---`).
- Tests: `packages/interop-formats/tests/mandor/import/` (un `tags` dentro del `body` no llega,
  con y sin `item.tags`); `build-import-plan.test.ts`, caso `names a doc as the app will`
  (front matter con título; sin front matter, el nombre del archivo; un `title` del documento que
  no coincide no se usa).

**No hacer.** No quitar `title` del esquema del documento: el contrato publicado lo admite y
quitarlo rompe archivos que hoy validan. No escribir el `title` en el front matter al importar:
sería cambiar el texto que la persona guardó.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests/mandor packages/store-fs/tests/import`.

### [ ] Fase 3: `--prune` no borra lo que una persona editó

**Objetivo.** `mandor import --prune` deja en su sitio un item importado que alguien editó
después, y lo dice.

```check
contains packages/interop-core/src/plan/import-plan.ts "edited: drifted(current)"
contains apps/cli/src/import/import-command.ts "entry.edited"
file packages/interop-core/tests/plan/import-plan-removal-edited.test.ts
contains apps/cli/src/cli/usage.ts "is never pruned"
```

**Cambios.**

- `packages/interop-core/src/plan/import-plan.ts`: `ImportPlanEntry` gana
  `edited?: boolean | undefined`, con su comentario (una baja de algo que una persona cambió desde
  la importación). `removalsOf` lo escribe: `edited: drifted(current)`. El esquema zod del plan
  (el que prueba `import-plan-schema.test.ts`) gana el campo opcional.
- `apps/cli/src/import/import-command.ts:29–39`, `chosen`: la baja se marca con
  `entry.class === 'removal' && entry.edited !== true`. El comentario de encima lo dice.
- `apps/cli/src/import/import-report.ts`: una baja sin marcar con `edited` informa
  `keptOut: 'edited'`, no `'not-pruned'`. Como `KEPT_OUT_OF_CLASS` elige por clase, la excepción
  va en la función que la lee (`outcomeOf`), antes de consultar la tabla.
- `apps/cli/src/import/import-text.ts`: el texto de `edited` sirve para las dos clases; se
  comprueba que no diga «update».
- `apps/cli/src/cli/usage.ts` (`IMPORT_USAGE`, la línea de `--prune`) y la sección de import de
  `apps/cli/README.md`: «…what a person edited since is never pruned».
- La ventana de importación de las apps no cambia: una baja ya empieza sin marcar.
- Tests: `import-plan-removal-edited.test.ts` (baja editada → `edited: true`; baja intacta →
  `false`; baja sin huella guardada → `false`); `import-command.test.ts` (con `--prune`, la
  editada sigue en disco y la intacta se borra); `import-report.test.ts` y `import-text.test.ts`.

**No hacer.** No añadir un `--force`: quien quiere borrar lo editado lo borra en la app. No
cambiar qué empieza marcado en la ventana.

**Cierre.** `npm run ci:test -- packages/interop-core/tests/plan apps/cli/tests/unit-node/import`.

### [ ] Fase 4: Renombrar una operación no la duplica

**Objetivo.** Reimportar un OpenAPI después de cambiar el `summary` de una operación, o de
renombrar o mover su item en Mandor, actualiza ese item y no crea otro.

```check
contains packages/schema/src/collection/item-origin-schema.ts "key: z.string()"
contains packages/interop-formats/src/openapi/import/request-resource.ts "key: operationKey("
file packages/interop-core/tests/plan/import-plan-key.test.ts
contains packages/interop-core/src/plan/import-plan.ts "function sameKey("
```

**Cambios.**

- `packages/schema/src/collection/item-origin-schema.ts:5–11`: `itemOriginSchema` gana
  `key: z.string().optional()`, con su comentario: cómo llama el documento a esto, estable aunque
  cambie su nombre.
- `packages/interop-formats/src/openapi/import/`: la operación del modelo intermedio conserva
  `operationId` (hoy `map-operations.ts` no lo guarda). `request-resource.ts:74` añade al origen
  `key: operationKey(operation)`, función nueva del mismo archivo: el `operationId` si viene y no
  está vacío; si no, el método en mayúsculas, un espacio y la ruta de la operación como la
  escribe el documento (`GET /orders/{id}`). La huella (`fingerprintOf`) no incluye la clave.
- `packages/interop-core/src/plan/import-plan.ts`:
    - `function sameKey(current: ExistingResource, resource: ImportResource): boolean`: mismo
      `place`, mismo origen (`sameOrigin`) y las dos claves presentes e iguales.
    - Antes de comparar por ruta, un paso nuevo: cada recurso que trae clave y encuentra un
      existente con `sameKey` toma la ruta de ese existente. Si dos existentes comparten clave
      (una copia hecha en la app), gana el de la ruta que el recurso traía; si ninguno la tiene,
      el primero por orden de ruta. El resto del diff sigue igual: con la ruta ya alineada, la
      entrada sale como `update` y el existente deja de contar como baja.
    - Un existente sin clave se compara por ruta, como hoy.
- `packages/store-fs/src/import/import-existing.ts` no cambia: ya entrega el `origin` entero del
  item, y la clave viaja dentro.
- Tests:
    - `import-plan-key.test.ts`: cambio de `summary` → un `update`, ninguna alta ni baja; item
      renombrado en Mandor → `update` en su ruta nueva; item movido de carpeta → `update` donde
      está; existente sin clave → por ruta, como antes; dos existentes con la misma clave; dos
      documentos distintos con el mismo `operationId` no se cruzan (distinto `sourceId`).
    - `request-resource.test.ts`: la clave con y sin `operationId`, y que la huella no cambia por
      añadirla.
    - `packages/store-fs/tests/import/apply-import-plan.test.ts`: importar, renombrar el item en
      disco, reimportar con el `summary` cambiado: un solo archivo, con los scripts que se le
      añadieron intactos si la actualización se dejó fuera por editada.
- `docs/specs/mandor.md`, sección de importación: la clave, su respaldo por ruta y el caso de los
  items anteriores.

**No hacer.** No migrar los items ya importados: ganan la clave al reimportarse. No usar la clave
para carpetas ni entornos. No cambiar cómo se nombra el archivo de un item nuevo.

**Cierre.** `npm run ci:verify`.

## Deudas

Ninguna todavía.
