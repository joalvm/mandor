# Plan 06 — Importar y exportar no pierde nada sin decirlo

## Contexto

Mandor lee y escribe siete formatos (`packages/interop-formats/src/`: `mandor`, `postman`,
`insomnia`, `bruno`, `openapi`, `asyncapi`, y `har` solo lectura). Hay muchos tests por pieza
(55 de Postman, 87 de Bruno, 46 de Insomnia…) y una suite entre formatos
(`packages/interop-formats/tests/conformance/`). Lo que esa suite prueba hoy:

- `all-formats.ts` define **una muestra mínima**: un workspace con un GET sin cuerpo, o un
  mensaje vacío. `every-format.test.ts` escribe esa muestra y comprueba que al leerla vuelven
  **los nombres** de los items, que el formato se reconoce y que el secreto no sale.
- `deep-folders.test.ts` y `unkept-levels.test.ts` cubren carpetas y lo que un formato declara
  no guardar de un nivel (`format.unkept`, `format.unwritten`).

Nadie compara, campo por campo, un workspace completo antes y después de pasar por cada
formato. Una pérdida en un cuerpo multipart, en un ejemplo guardado, en un ajuste de conexión o
en un script de carpeta solo aparece si existe el test de esa pieza en ese formato. Un campo
nuevo del dominio no obliga a nadie a mirar los siete formatos.

Tampoco hay prueba de entrada hostil: un archivo cortado a la mitad o con bytes cambiados debe
terminar en el error de lectura del formato, nunca en una excepción suelta ni en un bloqueo.

## Decisiones base

- **Una muestra completa por app, y un guard que la obliga a crecer.** La muestra usa cada
  campo y cada variante del dominio. Un test recorre los esquemas zod del dominio y falla si
  algún campo o variante no aparece en la muestra: un campo nuevo rompe el test hasta que la
  muestra lo incluye, y entonces los siete formatos lo ven.
- **Toda diferencia de ida y vuelta está en una tabla, o es un fallo.** Por formato, una tabla
  tipada: ruta del campo → nota que el formato declara (`unkept` / `unwritten`). Diferencia
  fuera de la tabla: pérdida silenciosa, falla. Fila de la tabla que ya no se pierde: sobra,
  falla. Nota que el formato no declara: el usuario no la vería, falla.
- **El formato propio no pierde nada.** Su tabla está vacía por regla, en las dos apps.
- **Lo que un formato ajeno puede llevar, lo lleva.** Una pérdida encontrada se arregla si el
  formato tiene dónde guardarlo; se declara solo si no tiene.
- **Sin informe.** Las notas por fila del diálogo ya existen y son lo único que se muestra. No
  vuelve el informe de importación ni de exportación.
- **Entrada rota = error con nombre.** Cada formato tiene su error de lectura
  (`*-parse-error.ts`). Cualquier otra clase de error al leer es un fallo.

## No entra aquí

- Tipos estrictos del formato propio y su contrato público: planes 08 a 10.
- Formatos nuevos.
- Importar es parcial por diseño (`packages/store-fs/src/import/apply-import-plan.ts`: «A write
  or removal that fails answers with its reason and the rest still go»): no se cambia.
- El parser de curl (`packages/codegen`): entra solo en la fase 5, como lector.

## Librerías antes que código

| Pieza                    | Candidata                             | Decisión                                                                                                                 |
| ------------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Recorrer los esquemas    | `z.toJSONSchema` de zod 4 (instalado) | Se usa: el guard recorre `properties`, `enum` y `oneOf` del JSON Schema, no los internos de zod                          |
| Diferencia por rutas     | `deep-diff`, `microdiff`              | No. Treinta líneas en `tests/conformance/support/`: solo hacen falta rutas de hojas distintas                            |
| Entrada rota con semilla | `fast-check`                          | No. Cortes y cambios de byte con el generador con semilla del plan 02 (copiado al paquete: los tests no cruzan paquetes) |

El plan no añade dependencias.

## Las dos apps

| Pieza                        | Dónde vive                                      | Quién la usa                  |
| ---------------------------- | ----------------------------------------------- | ----------------------------- |
| Muestra completa de Request  | `packages/interop-formats/tests/conformance/`   | Formatos que escribe Request  |
| Muestra completa de Realtime | `packages/interop-formats/tests/conformance/`   | Formatos que escribe Realtime |
| e2e de ida y vuelta          | `apps/sync/tests/e2e/`, `apps/async/tests/e2e/` | Una por app, en el mismo PR   |

## Criterios de entrada

Ningún paquete nuevo. Todo vive en tests, salvo los arreglos de pérdidas en
`packages/interop-formats/src/` y `packages/interop-core/src/`.

### [x] Fase 1: Una muestra completa por app, y un guard que la mantiene completa

**Objetivo.** Existe un workspace de Request y uno de Realtime que usan todo el dominio, y un
test que falla si el dominio gana un campo o una variante que la muestra no tiene.

```check
file packages/interop-formats/tests/conformance/full-sync-workspace.ts
file packages/interop-formats/tests/conformance/full-async-workspace.ts
file packages/interop-formats/tests/conformance/sample-covers-domain.test.ts
file packages/interop-formats/tests/conformance/support/schema-leaves.ts
```

**Cambios.**

- `full-sync-workspace.ts` (nuevo): un `WorkspaceData` de Request con: cada tipo de cuerpo que
  admite el esquema del request (incluidos multipart con parte de texto y de archivo, y
  GraphQL con variables y nombre de operación), cada esquema de autenticación, cabeceras y
  parámetros encendidos y apagados, ejemplos guardados, scripts antes y después en workspace,
  carpeta y request, ajustes del request distintos del valor por defecto, tres niveles de
  carpetas con variables, cabeceras y auth, etiquetas, descripciones, dos entornos (uno con un
  secreto), globales, dos notas (una con título) y un schema GraphQL guardado.
- `full-async-workspace.ts` (nuevo): lo mismo para Realtime: una conexión por transporte
  (`websocket`, `socketio`, `graphql`) con todos sus ajustes fuera del valor por defecto
  (reconexión, keepalive, subprotocolos, parámetros de conexión, proxy, TLS), mensajes de cada
  tipo de payload y dirección, con esquema de payload, operaciones GraphQL, carpetas, scripts,
  entornos y notas.
- `support/schema-leaves.ts` (nuevo): dado el JSON Schema de un esquema zod
  (`z.toJSONSchema`), la lista de rutas de hoja y de variantes (`enum`, `oneOf` / `anyOf` con
  discriminante).
- `sample-covers-domain.test.ts` (nuevo): para cada esquema raíz del dominio que viaja en un
  workspace (los que nombra `workspaceBundleSchema` de
  `packages/schema/src/bundle/workspace-bundle-schema.ts`, más el cuerpo de cada tipo de item,
  que el bundle deja como `record`), cada hoja y cada variante aparece al menos una vez en la
  muestra de su app. Una lista corta y comentada de exenciones para lo que no es dato del
  usuario (ids generados).

**No hacer.** Tocar `all-formats.ts`: la muestra mínima sigue sirviendo a los tests de hoy.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests/conformance` y
`npm run ci:check -- packages/interop-formats/tests/conformance`.

### [ ] Fase 2: El formato propio vuelve idéntico, en las dos apps

**Objetivo.** Exportar la muestra completa al formato de Mandor y leerla de vuelta da el mismo
workspace, campo por campo, sin excepción.

```check
file packages/interop-formats/tests/conformance/support/leaf-differences.ts
file packages/interop-formats/tests/conformance/mandor-lossless.test.ts
```

**Cambios.**

- `support/leaf-differences.ts` (nuevo): `leafDifferences(before, after): string[]`, rutas de
  hoja que difieren, con arrays por índice y orden de claves ignorado.
- `support/read-back.ts` (nuevo): escribe un `WorkspaceData` con un formato
  (`codec.documentsOf` y `codec.textOf`), lo lee (`codec.read`) y lo devuelve como
  `WorkspaceData` por el mismo camino que usa el import (recursos → plan → datos), sin disco.
- `mandor-lossless.test.ts` (nuevo): `mandorFormatFor('sync')` con la muestra de Request y
  `mandorFormatFor('async')` con la de Realtime: `leafDifferences` vacío. El valor del secreto
  es la única diferencia permitida y se comprueba aparte: vuelve vacío.
- Cada diferencia que aparezca se arregla en `packages/interop-formats/src/mandor/` en esta
  fase, con su test de pieza al lado.

**No hacer.** Añadir exenciones para que pase.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests/conformance packages/interop-formats/tests/mandor`
y `npm run ci:check -- packages/interop-formats`.

### [ ] Fase 3: Postman, Insomnia y Bruno: cada pérdida está declarada o arreglada

**Objetivo.** Para los tres formatos de cliente, la ida y vuelta de la muestra completa solo
difiere en lo que la tabla del formato lista, y cada fila tiene una nota que el usuario ve.

```check
file packages/interop-formats/tests/conformance/client-formats-ledger.test.ts
file packages/interop-formats/tests/conformance/losses/postman-losses.ts
file packages/interop-formats/tests/conformance/losses/insomnia-losses.ts
file packages/interop-formats/tests/conformance/losses/bruno-losses.ts
```

**Cambios.**

- `losses/<formato>-losses.ts` (nuevos): tabla tipada `readonly { path: RegExp; note: string }[]`.
  `note` es una de las claves que el formato declara en `unkept` o `unwritten`.
- `client-formats-ledger.test.ts` (nuevo), por formato y por app que ese formato sirve (Bruno e
  Insomnia llevan WebSocket: también la muestra de Realtime):
    - toda ruta de `leafDifferences` casa con alguna fila;
    - toda fila casa con alguna diferencia (sin filas de sobra);
    - toda `note` existe en lo que el formato declara, y `workspaceOutline` la pone en el nodo
      afectado de la muestra.
- Por cada diferencia sin fila: si el formato tiene dónde guardarlo, se arregla el escritor o
  el lector en `packages/interop-formats/src/<formato>/` con su test de pieza; si no, se añade
  la nota al formato (y su texto en `packages/i18n/src/lang/{en,es}/export.json` o
  `import.json`, `npm run i18n`) y la fila a la tabla.

**No hacer.** Una fila genérica (`/.*/`). Notas que solo existen en el test.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests` y
`npm run ci:check -- packages/interop-formats packages/i18n`.

### [ ] Fase 4: OpenAPI y AsyncAPI: lo que una especificación no lleva, se dice

**Objetivo.** Lo mismo para los dos formatos de especificación, que pierden más por naturaleza.

```check
file packages/interop-formats/tests/conformance/spec-formats-ledger.test.ts
file packages/interop-formats/tests/conformance/losses/openapi-losses.ts
file packages/interop-formats/tests/conformance/losses/asyncapi-losses.ts
```

**Cambios.**

- Igual que la fase 3, con `openapiFormat` (muestra de Request) y `asyncapiFormat` (muestra de
  Realtime).
- Además, lo que cada uno escribe con la muestra completa pasa el esquema oficial del formato:
  se amplía `official-schemas.test.ts` para usar las muestras completas además de la mínima.

**No hacer.** Inventar extensiones `x-mandor-*` para guardar lo que la especificación no lleva:
quien quiere ida y vuelta exacta usa el formato propio.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests` y
`npm run ci:check -- packages/interop-formats packages/i18n`.

### [ ] Fase 5: Un archivo roto termina en el error del formato, nunca en otra cosa

**Objetivo.** Para cada formato que lee, un documento cortado o con bytes cambiados se lee
bien o lanza el error de lectura de ese formato.

```check
file packages/interop-formats/tests/conformance/broken-input.test.ts
file packages/interop-formats/tests/conformance/support/seeded-random.ts
file packages/codegen/tests/curl/broken-curl.test.ts
```

**Cambios.**

- `support/seeded-random.ts` (nuevo): el generador con semilla (el del plan 02, copiado).
- `broken-input.test.ts` (nuevo): por cada formato de `ALL_FORMATS` y cada fixture suyo, 40
  variantes con semilla fija: cortado en una posición, un byte cambiado, una línea borrada, una
  línea repetida, vacío, solo espacios, un BOM delante, finales de línea `\r\n`. `codec.read`
  resuelve, o rechaza con una instancia del error de lectura del formato (los que hoy lanza
  cada `parse-*-document.ts`) o con el error de tamaño. Cualquier otra clase falla el test y se
  arregla en el lector.
- BOM y `\r\n` no son roturas: con ellos la lectura da lo mismo que sin ellos. Caso aparte en
  el mismo archivo.
- `packages/codegen/tests/curl/broken-curl.test.ts` (nuevo): lo mismo para el lector de curl,
  con comandos cortados, comillas sin cerrar, continuaciones de línea de PowerShell y de cmd, y
  texto que no es curl: contesta `invalid` (`packages/schema/src/request/curl-parse.ts`), nunca
  lanza.

**No hacer.** Medir tiempo con reloj en el test. Bajar el número de variantes.

**Cierre.** `npm run ci:test -- packages/interop-formats/tests/conformance packages/codegen/tests`
y `npm run ci:check -- packages/interop-formats packages/codegen`.

### [ ] Fase 6: Cada app exporta, importa y queda igual, con la app abierta

**Objetivo.** Un e2e por app exporta un workspace con el formato propio, lo importa en un
workspace nuevo y compara los dos árboles en disco.

```check
file apps/sync/tests/e2e/mandor-round-trip.spec.ts
file apps/async/tests/e2e/mandor-round-trip.spec.ts
contains docs/specs/mandor.md "ida y vuelta"
```

**Cambios.**

- Un spec por app: siembra el workspace desde la muestra completa de la fase 1 (por el import,
  que es el camino real), exporta desde el diálogo, importa el archivo en un workspace nuevo y
  compara las carpetas de los dos workspaces archivo a archivo (mismo contenido salvo los ids
  que el import genera). Sigue la forma de `apps/async/tests/e2e/asyncapi-round-trip.spec.ts`.
- `docs/specs/mandor.md`, apartado de intercambio: «La ida y vuelta por el formato propio es
  exacta. Cada formato ajeno declara lo que no guarda; un test falla si pierde algo sin
  declararlo».

**No hacer.** Comparar capturas.

**Cierre.** `npm run ci:e2e -- sync/tests/e2e/mandor-round-trip async/tests/e2e/mandor-round-trip`
y `npm run ci:verify`.

## Deudas

- `packages/store-fs/src/import/write-connection-entry.ts` escribe de una conexión solo nombre, url, transporte y `connectionExtrasOf`: al importar se pierden `environmentId`, `autoConnect`, `handshake` y `scripts`, y el transporte `graphql` se escribe como `websocket`. La prueba de ida y vuelta de este plan lee hasta el plan de importación, no hasta el disco, y no lo ve.
- `placeCollection` (`packages/interop-core/src/plan/place-collection.ts`) reubica solo la primera colección de un documento con varias: las demás conservan la ruta que traen.
