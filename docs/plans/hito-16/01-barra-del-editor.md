# Plan 01 — Los controles de cada editor viven en una barra de botones a su lado

## Contexto

Cada editor de las dos apps gasta bandas encima y debajo del texto, y cada una se armó distinta:

- **Request, body**: `RequestBodyBand.tsx` pone encima un `Select` con el tipo, un enlace
  «Formatear» y un `IconButton` de generar.
- **Request, respuesta**: `ResponseBodyBand.tsx` pone encima formato, «Vista previa», notas de
  tamaño, ajustar, copiar y guardar.
- **Realtime, mensaje**: `ConnectionStrip.tsx` pone «Enviar» en la tira de pestañas y
  `ComposerFooter.tsx` pone debajo del editor el nombre del evento, el ack, el lenguaje y
  «Beautify».
- **Schemas de las dos**: `SchemaPaneActions` (dentro de `SchemaPane.tsx`) y la barra
  `example-schema-bar` de `ExampleSchema.tsx`.
- **GraphQL**: `QueryTools` dentro de `GraphqlQueryEditors.tsx`, y la documentación plegada deja
  un segundo riel, `SchemaDocsRail.tsx` sobre `PaneRail.tsx`.

Son hasta 60 px de alto perdidos por editor, un `Select` cuadrado con texto que no aporta, y el
mismo botón (formatear, generar) con tres aspectos. El texto del usuario es lo que tiene que ganar.

El plan pone todo eso en **una barra vertical de botones de icono pegada al editor**, igual en las
dos apps. El diseño está aprobado y sus medidas están enteras en este archivo: no hay otra fuente.

## Decisiones base

- **Una sola pieza en `@mandor/ui`**, `EditorRail` y sus hijos, compuesta en árbol. Los editores
  ponen botones dentro; ninguno dibuja el suyo.
- **La barra mide según el ancho de su panel.** Un panel angosto no puede llevar botones enormes.
  Sale de una container query, con mínimo y máximo (tabla de medidas).
- **La barra va a la derecha; la persona puede pasarla a la izquierda.** Una preferencia para
  todos los editores de las dos apps, respuesta incluida. Se cambia en Ajustes o con clic derecho
  sobre la barra.
- **Nada apagado.** Lo que no aplica no se dibuja: sin JSON no hay «Generar», sin Socket.IO no hay
  ack. Ningún botón `disabled`.
- **Enviar.** En Realtime es el primer botón de la barra, el único en acento. En Request se queda
  en la barra de la URL, donde está: el destino y el envío son una misma línea.
- **El tipo se elige en una paleta, no en un `Select`.** El botón muestra el icono del tipo
  elegido; su nombre lo dice el tooltip. La paleta es el `DropdownMenu` de Radix que ya está en el
  repo, con `RadioGroup`: trae teclado, foco y lectura en voz alta.
- **La documentación de GraphQL es un botón más de la barra** y se abre del lado contrario a ella.
  Muere el riel propio y el chevrón de cerrar: abrir y cerrar es el mismo botón.
- **El nombre del evento Socket.IO se edita en la miga** (`ConnectionCrumbs`), que ya es donde se
  lee. Es un dato del mensaje, no una acción del editor.
- **Las notas de la respuesta** («2 MB de 40 MB», «muy grande para ordenar», «Cargar más») pasan a
  una línea al pie que existe solo cuando el body está incompleto o sin ordenar.
- **El foco no estrena regla**: cada botón lleva `data-focus-frame` y borde transparente de 1 px;
  `focus.css` ya lo recolorea, y en acento usa el color del texto.
- **Movimiento**: con movimiento reducido no queda ningún desplazamiento ni escala, solo fundidos.
- **El texto no cambia de sitio al cambiar el lado.** El orden del DOM es siempre editor → barra;
  el lado es CSS (`order`). Así Monaco no se vuelve a montar.

### Medidas

Todas son variables en `[data-part='editor-rail']`, que lee el ancho de `editor-rail-frame`
(`container-type: inline-size`):

| Qué                            | Valor                                                               | Resultado               |
| ------------------------------ | ------------------------------------------------------------------- | ----------------------- |
| Lado del botón `--rail-button` | `round(clamp(28px, 14px + 5cqi, 36px), 4px)`                        | 28 / 32 / 36            |
| Icono `--rail-icon`            | `calc(var(--rail-button) / 2 + 2px)`; en Enviar, −2 px              | 16 / 18 / 20            |
| Hueco y radio `--rail-gap`     | `calc(var(--rail-button) / 4 - 1px)`                                | 6 / 7 / 8               |
| Ancho de la barra              | `calc(var(--rail-button) + 2 * var(--rail-gap))`                    | 40 / 46 / 52            |
| Relleno de la barra            | `4px 0 8px`                                                         |                         |
| Línea entre grupos             | 20×1 px, `color-mix(in srgb, var(--text-primary) 13%, transparent)` | mismo hueco a cada lado |

El hueco entre dos botones, y entre un botón y la línea, es **siempre** `--rail-gap`: sale del
`gap` del flex, nunca de márgenes.

### Estados y movimiento

| Qué                 | Regla                                                                                                                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Botón               | fondo transparente, `--text-secondary`; puntero: `--text-primary`. `transition: color 120ms ease, background-color 120ms ease, transform 140ms var(--mandor-ease-out)`                                                     |
| Encendido o abierto | fondo `--surface-control-active`; con puntero, `color-mix(in srgb, var(--text-primary) 8%, var(--surface-control-active))`                                                                                                 |
| Pulsado             | `scale(0.94)`                                                                                                                                                                                                              |
| Velo del puntero    | un solo cuadrado `--surface-control-hover` detrás de los botones, que viaja de uno a otro: `translateY` 180 ms, opacidad 120 ms, `scale(0.94)` mientras hay uno pulsado                                                    |
| Enviar              | `--solid-accent`, icono relleno. Puntero: el avión avanza `translate(1px, -1px)`, 200 ms. Clic: sale a `(18px, -18px)` y el siguiente entra desde `(-14px, 14px)`, 300 ms. Con `Ctrl+Enter` no se mueve nada               |
| Formatear           | al pulsar, las tres chispas a `scale(0.3)` y opacidad 0.2 en 80 ms; vuelven en 320 ms                                                                                                                                      |
| Documentación       | libro abierto con una hoja levantada. Abierta: la hoja pasa al otro lado, `scaleX(-1)` con origen `12px 12px`, 320 ms. Al pulsar, `scaleX(0.5)` en 100 ms (abierta, `-0.5`). Barra a la izquierda: glifo en espejo         |
| Cambio de lado      | la barra entra en 200 ms, opacidad más 10 px desde el lado del editor                                                                                                                                                      |
| Tooltip             | hacia el editor, a 10 px, 30 px de alto, radio 8; 420 ms el primero, los siguientes al instante; no sale con su paleta abierta. Dentro: nombre, detalle en `--text-secondary`, teclas de 18 px y radio 4                   |
| Paleta              | 184 px, relleno 6, filas de 34 px con hueco 4 y radio 6; icono de 18 más 12 hasta el nombre; la elegida, rellena y peso 550, sin marca de check. Grupos: línea de 1 px con 10 px a los lados. 150 ms, 6 px y `scale(0.97)` |

## Ajustes de la revisión · fases 1 y 5

Tres observaciones de la auditoría, ya resueltas. Mandan sobre lo que diga el resto del plan.

- **ACK: doble check.** La flecha `reply` bajo Enviar se lee como Deshacer. El botón usa el
  Codicon `check-all`, la marca que la mensajería ya enseñó para «recibido». Nombre accesible
  «Esperar confirmación (ACK)», `aria-pressed`, y encendido distinguible sin depender del color
  (relleno del botón, como los demás encendibles de la barra).
- **Poca altura.** La escala de la barra responde al ancho, no al alto. Cuando sus acciones no
  caben, la barra se desplaza por dentro (`overflow-y: auto`, sin barra de desplazamiento
  visible, recorrible con flechas). Enviar no se desplaza: queda fijo arriba. Si una acción con
  foco deja de pintarse, el foco pasa al editor. La fase 1 lo prueba en el ui-lab con un editor
  de 160 px de alto y cinco acciones.
- **Movimiento.** Se mantiene la animación aprobada del avión. No confirma entrega: el ACK real
  se lee en la actividad. Sin estudio previo.

## No entra aquí

- El método QUERY: [plan 02](02-metodo-query.md).
- Params, cabeceras y cookies: son tablas, no editores. Siguen como están. Ver los params como JSON es el
  [plan 03](03-params-como-json.md).
- La barra de la URL de Request y la de la conexión de Realtime.
- El editor de scripts y el de Markdown: no tienen bandas que quitar. Si piden barra, entra la
  misma pieza con su propio cambio.
- Reordenar, ocultar o agregar botones por la persona.

## Librerías antes que código

Ninguna dependencia nueva.

| Pieza                     | Candidata                                   | Decisión                                                                  |
| ------------------------- | ------------------------------------------- | ------------------------------------------------------------------------- |
| Barra con flechas y foco  | `Toolbar` de `radix-ui` (ya instalado)      | Entra. Da `role="toolbar"`, flechas, Inicio y Fin                         |
| Paleta de opciones        | `DropdownMenu` de `radix-ui` (ya instalado) | Entra, con `RadioGroup`. La lista es corta: sin buscador                  |
| Tooltip con espera propia | `Tooltip` de `radix-ui` (ya instalado)      | Entra, con su `Provider` por barra: 420 ms y sin espera entre vecinos     |
| Clic derecho              | `ContextMenu` de `@mandor/ui`               | Entra el que ya existe                                                    |
| Tamaño según el panel     | container queries y `round()` de CSS        | Entra CSS. Ni `ResizeObserver` ni estado                                  |
| Velo que viaja            | `attr(data-y type(<length>))` de CSS        | Entra: el repo ya mueve así el divisor (`data-position` en `runtime.css`) |
| Movimiento                | librería de animación                       | No. Son transiciones de CSS                                               |

## Las dos apps

| Pieza                                          | Dónde vive                          | Quién la usa                                                               |
| ---------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------- |
| `EditorRail*` y `rail.css`                     | `packages/ui/src/components/rail/`  | las dos, `graphql-editor` y el ui-lab                                      |
| Preferencia `editor.railSide`                  | `packages/schema`, `packages/prefs` | las dos                                                                    |
| Barra de `SchemaPane`                          | `packages/ui`                       | las dos                                                                    |
| Barra de GraphQL y documentación               | `packages/graphql-editor`           | las dos                                                                    |
| Tipo de body, tarjetas de «Ninguno», respuesta | `apps/sync`                         | Request: solo ahí el item tiene tipo de body y una respuesta directa       |
| Enviar, ack y nombre del evento                | `apps/async`                        | Realtime: el mensaje no tiene destino propio y sale por la conexión activa |

## Criterios de entrada

- `EditorRail*` nace en `ui` con seis consumidores en este mismo PR: `SchemaPane`, body y respuesta
  de Request, mensaje y operación de Realtime, y GraphQL.
- Ningún paquete nuevo.
- `SplitPane` gana una prop, `lead`, porque la documentación tiene que poder abrirse al final sin
  mover los editores en el árbol.

### [x] Fase 1: La barra existe en el ui-lab, con sus iconos, medidas y movimiento

**Objetivo.** La pieza completa se ve y se prueba en el ui-lab, en los tres tamaños y los dos
temas, antes de tocar un editor.

```check
file packages/ui/src/styles/rail.css
contains packages/ui/src/styles/index.css "rail.css"
contains packages/ui/src/styles/rail.css "container-type: inline-size"
contains packages/ui/src/styles/rail.css "5cqi"
exports @mandor/ui EditorRailFrame
exports @mandor/ui EditorRailPalette
exports @mandor/ui EditorRailSend
tested packages/ui/src/components/rail/EditorRailFrame.tsx
tested packages/ui/src/components/rail/EditorRail.tsx
tested packages/ui/src/components/rail/EditorRailButton.tsx
tested packages/ui/src/components/rail/EditorRailSend.tsx
tested packages/ui/src/components/rail/EditorRailRule.tsx
tested packages/ui/src/components/rail/EditorRailTip.tsx
tested packages/ui/src/components/rail/EditorRailPalette.tsx
tested packages/ui/src/components/rail/useRailVeil.ts
matches packages/icons/icon-sources.json /"send-filled"/
matches packages/icons/icon-sources.json /"urlencoded"/
file packages/icons/authoring/docs.svg
no-file docs/plans/hito-16/iconos
matches tools/ui-lab/src/nav/pages-components.ts /EditorRailPage/
```

**Cambios.**

- **Iconos.** Mover los siete SVG de `docs/plans/hito-16/iconos/` a `packages/icons/authoring/` y
  borrar la carpeta. Entradas en `packages/icons/icon-sources.json`, con el hash de cada archivo, y
  `npm run icons`:

    | Intención                                        | Fuente                                                                     |
    | ------------------------------------------------ | -------------------------------------------------------------------------- |
    | `json`, `binary`, `none`, `check-all`            | Codicons `json`, `file-binary`, `circle-slash`, `check-all`                |
    | `docs`, `text`, `form`, `urlencoded`, `generate` | propia, `authoring/<nombre>.svg`                                           |
    | `send-filled`                                    | propia, con `"mirrored": true` como `send`                                 |
    | `format` (hoy, Codicon `wand`)                   | derivada de `codicons:wand`: la misma varita, con cada chispa en su `path` |

    El orden de los `path` es contrato, porque el CSS los mueve por posición: en `format`, 1 la
    varita y 2–4 las chispas; en `docs`, 1 la tapa, 2 el borde con sus líneas y 3 la hoja. Lo fija
    un test en `packages/icons/tests/`.

- **`packages/ui/src/components/rail/`**, un componente por archivo:
    - `EditorRailFrame`: fila flex, `data-part="editor-rail-frame"`, contenedor de la medida. Su
      primer hijo es el editor; el último, la barra.
    - `EditorRail` (`label`): `Toolbar.Root` vertical, `data-side`, el `Provider` de tooltips y el
      velo. Si ninguno de sus hijos dibuja nada, no ocupa ancho: `:not(:has(button))` la oculta.
    - `EditorRailButton` (`icon`, `label`, `active`, `detail`, `shortcut`): `aria-pressed` solo
      cuando recibe `active`; pasa `ref` y el resto de props para poder ser disparador de una capa.
      `data-icon={icon}` para el CSS de los glifos que se mueven.
    - `EditorRailSend` (`label`, `shortcut`, `onClick`): acento y vuelo del avión, con
      `data-variant="primary"` para el foco. El vuelo se reinicia con `key` en el `span` del icono,
      contando clics.
    - `EditorRailRule`: `Toolbar.Separator`.
    - `EditorRailTip`: el tooltip, hacia el editor.
    - `EditorRailPalette` (`icon`, `label`, `detail`, `value`, `onValueChange`, `groups`), con
      `groups: readonly { label: string; options: readonly { icon, label, value }[] }[]`. `side`
      hacia el editor, `align="start"`, `sideOffset` 10, `alignOffset` −5: la primera fila queda a la
      altura del botón.
    - `useRailVeil`: el puntero sobre un botón escribe `data-y` en el velo por `ref`; salir de la
      barra lo apaga. Sin estado de React.
- **Anidado del disparador**, en este orden: `Tooltip.Trigger` › `Toolbar.Button` ›
  `DropdownMenu.Trigger` › botón, todos con `asChild`. Así las flechas las resuelve la barra y Enter,
  Espacio y clic abren la paleta. Un test lo fija: flecha abajo sobre «Tipo» pasa al botón
  siguiente y no abre nada; Enter abre.
- **`packages/ui/src/styles/rail.css`** en la capa `components`, importado en `index.css` tras
  `table.css`, con las tablas de arriba. El lado sale de `data-side`; sin distinguir izquierda de
  derecha en el componente. Con movimiento reducido (`:root[data-motion='reduced']` y la media query
  del sistema, como en `scales.css`) no hay `transform` en barra, velo, glifos ni paleta.
- **ui-lab**: página `tools/ui-lab/src/components/editor-rail/`, registrada en `pages-components.ts`
  con icono `menu`: barra en paneles de 300, 480 y 900 px, a cada lado, con Enviar, encendido, paleta
  y línea.

**No hacer.** Tocar un editor. Leer la preferencia del lado: `EditorRail` nace con `side="right"` por
defecto y la fase 2 lo conecta.

**Cierre.** `npm run ci:check -- packages/ui packages/icons tools/ui-lab`. En el ui-lab, claro y oscuro:
mismo hueco entre todos los botones y con la línea; el velo viaja sin saltos; paleta y tooltip salen
hacia el editor; con movimiento reducido, solo fundidos.

### [x] Fase 2: La persona elige el lado, en Ajustes o con clic derecho

**Objetivo.** «Barra de botones: derecha o izquierda» existe en las dos apps y todas las barras la
siguen.

```check
contains packages/schema/src/preference/editor-preferences.ts "editor.railSide"
contains packages/i18n/src/lang/es/preferences.json "editorRailSideHelp"
contains packages/i18n/src/lang/en/preferences.json "editorRailSideHelp"
exports @mandor/ui EditorRailProvider
exports @mandor/ui useEditorRailSide
tested packages/ui/src/components/rail/EditorRailProvider.tsx
tested packages/ui/src/components/rail/EditorRailMenu.tsx
tested packages/prefs/src/EditorRailPreferences.tsx
contains packages/prefs/src/preferences-application.tsx "EditorRailPreferences"
contains docs/specs/mandor.md "barra de botones"
```

**Cambios.**

- `packages/schema/src/preference/editor-preferences.ts`: entrada `editor.railSide`, `select`, valores
  `['right', 'left']`, por defecto `right`, sección `editor`, ámbito `app`, después de
  `editor.wordWrap`. Ajustes la dibuja sola.
- `packages/i18n/src/lang/{es,en}/preferences.json`:

    | Clave                   | es                                                                                         | en                                                                                                  |
    | ----------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
    | `editorRailSide`        | Barra de botones                                                                           | Button rail                                                                                         |
    | `editorRailSideHelp`    | A qué lado del editor van sus botones. En GraphQL, la documentación se abre del otro lado. | Which side of the editor its buttons are on. In GraphQL, the documentation opens on the other side. |
    | `editor-railSide-right` | Derecha                                                                                    | Right                                                                                               |
    | `editor-railSide-left`  | Izquierda                                                                                  | Left                                                                                                |
    | `editorRailMoveLeft`    | Mover a la izquierda                                                                       | Move to the left                                                                                    |
    | `editorRailMoveRight`   | Mover a la derecha                                                                         | Move to the right                                                                                   |
    | `editorRailSettings`    | Ajustes del editor…                                                                        | Editor settings…                                                                                    |

- `EditorRailProvider` en `ui` (contexto): `{ side, labels, onMove, onSettings }`. Sin proveedor, la
  barra va a la derecha y no tiene menú: es lo que ven el ui-lab y los tests que no lo montan.
- `useEditorRailSide()` devuelve `{ side, towardEditor, farEdge }`: hacia dónde abren las capas y en
  qué borde lógico (`start` o `end`) queda el lado contrario. Usa `useWritingDirection`, porque
  derecha e izquierda son físicas y `SplitPane` mide en lógico.
- `EditorRailMenu`: el `ContextMenu` de la barra, con «Mover a la …» (el lado contrario) y «Ajustes
  del editor…».
- `packages/prefs/src/EditorRailPreferences.tsx`, montado en `PreferencesApplication` dentro de
  `TextDirection`, porque necesita los textos: lee `values['editor.railSide']`, escribe con
  `writePreference` y abre Ajustes con `openSettings('general')`.
- `docs/specs/mandor.md` §Diseño: una viñeta para la barra de botones (dónde va, cómo mide, qué la
  mueve) y `lado de la barra de botones` en la lista de ajustes del editor.

**No hacer.** Un lado por editor o por pestaña. Arrastrar la barra con el puntero.

**Cierre.** `npm run ci:check -- packages/ui packages/schema packages/prefs packages/i18n`. En el
ui-lab, un proveedor con los dos lados: la barra cambia sin parpadear, los tooltips se voltean y el
libro también.

### [x] Fase 3: Schemas, body y ejemplos de Request sin bandas

**Objetivo.** En Request, escribir un body o un schema ocupa toda la tarjeta, y el tipo se elige en la
barra o en seis tarjetas cuando aún no hay body. Los schemas de Realtime ya llegan con su barra.

```check
absent packages/ui/src/components/editor/SchemaPane.tsx "schema-pane-actions"
contains packages/ui/src/components/editor/SchemaPane.tsx "EditorRailFrame"
contains packages/ui/src/components/editor/SchemaSettings.tsx "EditorRailButton"
no-file apps/sync/src/renderer/features/requests/components/body/RequestBodyBand.tsx
tested apps/sync/src/renderer/features/requests/components/body/RequestBodyRail.tsx
tested apps/sync/src/renderer/features/requests/components/body/RequestBodyChoices.tsx
contains apps/sync/src/renderer/features/requests/components/body/body-kinds.ts "BODY_TYPE_ICONS"
absent apps/sync/src/renderer/features/requests/components/examples/ExampleSchema.tsx "example-schema-bar"
absent apps/sync/src/renderer/features/requests/components/examples/ExampleResponse.tsx "example-body-beautify"
absent apps/sync/src/renderer/response/ResponseSchema.tsx "Select,"
absent packages/i18n/src/lang/es/requests.json "exampleSchemaOwner"
no-match apps/sync/tests/e2e /combobox', \{ name: '(Body type|Tipo de body)'/
```

**Cambios.**

- `SchemaPane.tsx`: `SchemaPaneActions` desaparece. El panel es un `EditorRailFrame` con el editor y
  sus reglas rotas, y un `EditorRail`. Orden: `children` (lo que pone quien lo monta), Formatear,
  Generar (`generate`), Opciones (`sliders`). `labels` gana `rail`, el nombre de la barra, y
  `format` opcional: con él se dibuja Formatear, que corre `editor.run('format')`.
- `SchemaSettings.tsx`: su botón pasa a `EditorRailButton icon="sliders"`. Sigue abriendo el mismo
  diálogo.
- `editor.json` (es, en): `rail` = «Acciones del editor» / «Editor actions» y `format` = «Formatear» /
  «Format». Los usan todas las barras; mueren `beautify` de `requests.json` y `connections.json` a
  medida que sus bandas desaparecen.
- **Body de Request.** `RequestBodyBand.tsx` pasa a `RequestBodyRail.tsx`: paleta de tipo (con
  `BODY_TYPE_ICONS` en `body-kinds.ts`: `json`, `code`, `text`, `form`, `urlencoded`, `binary`,
  `none`), línea, Formatear y Generar. Con formulario, urlencoded o archivo queda solo el tipo, sin
  línea.
- `RequestBodyChoices.tsx` sustituye a lo que se ve hoy con «Ninguno»: seis tarjetas, una por tipo
  menos «Ninguno», con icono y nombre. Rejilla centrada de columnas de 104 px, máximo 328, hueco 8,
  76 px de alto, radio 10, borde `--border-subtle`, hueco 9 entre icono y nombre, `scale(0.97)` al
  pulsar. Medidas en `rail.css` junto a la barra.
- `RequestBodyEditor.tsx` es el `EditorRailFrame`, pegado a los bordes de la tarjeta: el panel Body
  deja `RequestSectionBody`, y las vistas que no son texto (tablas, archivo) ponen su propio margen.
- `ResponseSchema.tsx`: el `Select` de ejemplos pasa a paleta en la barra, solo con más de un ejemplo;
  su tooltip dice en `detail` el elegido.
- `ExampleResponse.tsx`: «Formatear» deja la tira de pestañas y va a la barra del body.
  `ExampleSchema.tsx`: barra con Generar y Opciones; se va el texto que repetía el estado, que ya
  lo dice el selector de la tira.
- Donde se ve el panel de schema del ui-lab (`tools/ui-lab/src/components/schema-pane/esquema.tsx`),
  añadir `rail` a sus textos.
- **Tests.** `SchemaPane`, `SchemaSettings`, `request-body-editor`, `request-sections`,
  `request-body-schema`, `request-body-variables`, `body-kinds`, `response-schema`,
  `ExampleResponse` y `ExampleSchema` pasan de `combobox`/`option` a `button`/`menuitemradio`. En e2e:
  `history`, `request-body-schema`, `request-item`, `request-road`, `request-send` y
  `support/spanish-flow.ts`.

**No hacer.** El body de la respuesta (fase 4). El pie del compositor de Realtime (fase 5): aquí solo
hereda la barra de `SchemaPane`.

**Cierre.** `npm run ci:test` sobre los tests tocados y `npm run ci:check -- packages/ui apps/sync apps/async`.
Con Request abierto: cambiar de tipo no pierde el texto; las sugerencias del editor salen junto al
cursor, no corridas por la barra; a 300 px de ancho los botones son de 28.

### [x] Fase 4: La respuesta de Request se lee entera, con sus acciones al lado

**Objetivo.** El body de la respuesta ocupa toda la tarjeta y sus acciones están en la misma barra que
el resto.

```check
no-file apps/sync/src/renderer/response/ResponseBodyBand.tsx
tested apps/sync/src/renderer/response/ResponseBodyRail.tsx
tested apps/sync/src/renderer/response/ResponseBodyNote.tsx
tested apps/sync/src/renderer/response/BodyFormatPalette.tsx
no-file apps/sync/src/renderer/response/BodyFormatMenu.tsx
no-match apps/sync/src /response-body-band/
```

**Cambios.**

- `ResponseBodyBand.tsx` pasa a `ResponseBodyRail.tsx`: formato, Vista previa (`preview`), Ajustar
  líneas (`wrap-text`), línea, Copiar, Guardar. Vista previa y Ajustar líneas se encienden con
  `active`. Los que hoy reciben `null` siguen sin dibujarse.
- `BodyFormatMenu.tsx` pasa a `BodyFormatPalette.tsx`. Iconos: JSON `json`; XML y HTML `code`;
  JavaScript `file-code`; Markdown `markdown`; texto `text`; hex y base64 `binary`.
- `ResponseBodyNote.tsx`: línea al pie del body con cuánto llegó, el aviso de tamaño y «Cargar más».
  No existe cuando el body está completo y ordenado.
- `docs/specs/mandor.md`: donde describe el body de la respuesta, la banda pasa a barra y pie.
- Tests `response-body-band` (renombrado a `response-body-rail`) y `response-body`.

**No hacer.** Cambiar qué formatos se ofrecen, el límite de carga ni la vista previa.

**Cierre.** `npm run ci:test` sobre los tests tocados, incluido `apps/sync/tests/e2e/request-send.spec.ts`.
Con una respuesta de 40 MB: el pie dice cuánto llegó, «Cargar más» avanza y el pie se va al terminar.

### [x] Fase 5: En Realtime, enviar y todo lo del mensaje sale de la barra

**Objetivo.** El mensaje de una conexión, el de una colección y la operación GraphQL se envían desde
el mismo botón de la barra, esté abierta la descripción, el schema o el payload.

```check
no-file apps/async/src/renderer/features/connections/components/strip/ComposerFooter.tsx
tested apps/async/src/renderer/features/connections/components/strip/ConnectionRailLead.tsx
absent apps/async/src/renderer/features/connections/components/strip/ConnectionStrip.tsx "SendIcon"
contains apps/async/src/renderer/outbound/components/panel/SendTargetPopover.tsx "EditorRailSend"
contains apps/async/src/renderer/features/messages/components/strip/MessageSend.tsx "SendTargetPopover"
contains apps/async/src/renderer/features/operations/components/panel/OperationSend.tsx "SendTargetPopover"
matches packages/ui/src/components/panel/Breadcrumbs.tsx /field\?:/
absent packages/i18n/src/lang/es/connections.json "Beautify"
no-match apps/async/tests/e2e /checkbox', \{ name: 'Wait for ack'/
contains docs/specs/mandor.md "Botón de enviar"
```

**Cambios.**

- `ConnectionRailLead.tsx`: Enviar, Esperar ack (`check-all`, encendible, solo Socket.IO) y línea. Lo
  ponen primero en su barra `ConnectionComposer`, `ConnectionSchema` y `ConnectionDescription`; esta
  última se envuelve en `EditorRailFrame`. Cada panel tiene su barra: sin portales.
- `ConnectionComposer`: después del arranque, Lenguaje (paleta: `json`, `text`, `binary`), Formatear y
  Generar. `ComposerFooter.tsx` y `composer-footer.test.tsx` se borran.
- `ConnectionStrip.tsx`: sale el botón Enviar de la tira. El borrador del nombre del evento sube a
  `EventHalf.tsx`, porque ahora lo escribe la miga y lo leen los dos.
- `Breadcrumbs.tsx`: prop opcional `field?: { label; value; onValueChange }`. Con ella el último tramo
  es un campo: `field-sizing: content`, mínimo 64 px, 26 de alto, peso 550. `ConnectionCrumbs` la pasa
  solo en Socket.IO.
- **Mensaje de colección**: `MessageToolbar` conserva el canal y el destino, que son su dirección. El
  tipo de payload y `MessageSend` van a la barra de las tres secciones de `MessageStrip`. Generar se
  dibuja solo con payload JSON y schema escrito.
- **Operación GraphQL**: `OperationSend` va a la barra. `operation-toolbar` conserva
  `GraphqlRunName` y con `empty:hidden` no ocupa nada cuando hay una sola operación.
  `GraphqlOperationHalf` deja el nombre en la miga y pasa su envío a la barra.
- `PopoverPanel` gana `side` opcional, para que «Enviar a…» abra hacia el editor.
- Enviar dice sus teclas con `shortcutLabel('$mod+Enter', isApplePlatform())` de `@mandor/shell`.
- `docs/specs/mandor.md` §Diferencias: fila nueva, justo en estos términos — «Botón de enviar |
  primero en la barra del editor: el mensaje no tiene destino propio | en la barra de la URL, junto
  al destino».
- **Tests.** `connection-composer*`, `connection-empty-event`, `EventHalf`, `GraphqlOperationHalf`,
  `MessageSend`, `MessageStrip`, `MessageToolbar`, `MessagePanel`, `OperationPanel`, `OperationSend` y
  `Breadcrumbs`. En e2e el botón conserva su nombre, `Send`; cambian `realtime-road` y
  `socketio-path` (ack: de `checkbox` a `button` con `aria-pressed`), `graphql-connection` (el botón
  ya no está en `operation-toolbar`), `editor-format` y `editor-type`.

**No hacer.** Cambiar qué se envía, por dónde o cuándo. Mover Conectar.

**Cierre.** `npm run ci:test` sobre los tests tocados y `npm run ci:check -- apps/async packages/ui`. Con
Realtime abierto y un servidor Socket.IO: enviar con clic y con `Ctrl+Enter` desde las tres secciones;
renombrar el evento en la miga y enviarlo; con WebSocket no aparece el ack ni el campo.

### [x] Fase 6: La documentación de GraphQL es un botón de la barra y se abre del lado contrario

**Objetivo.** GraphQL tiene una sola barra, de alto completo junto a la query y las variables, y la
documentación aparece enfrente de ella esté donde esté.

```check
no-file packages/ui/src/components/split/PaneRail.tsx
no-file packages/graphql-editor/src/components/docs/SchemaDocsRail.tsx
tested packages/graphql-editor/src/components/editor/GraphqlRail.tsx
absent packages/graphql-editor/src/components/editor/GraphqlQueryEditors.tsx "QueryTools"
matches packages/ui/src/components/split/SplitPane.tsx /lead\?:/
contains packages/ui/src/styles/runtime.css "data-lead='end'"
absent packages/i18n/src/lang/es/graphql.json "docsHide"
no-match apps/sync/tests/e2e /Hide documentation/
contains docs/specs/mandor.md "del lado contrario a la barra"
```

**Cambios.**

- `SplitPane.tsx`: prop `lead?: 'start' | 'end'` (por defecto `start`), que dice en qué borde queda la
  primera mitad. Con `end`, `data-lead="end"` y CSS: columnas `minmax(0, 1fr)` y la posición,
  `order: 2` en la primera mitad, divisor en `calc(100% - position)`, y `splitAxisOf` con la
  dirección de escritura invertida. El DOM no cambia de orden, así los editores no se vuelven a
  montar. Apilado (`fit` angosto) se ignora: la documentación va arriba.
- `GraphqlRail.tsx`: `children` (lo que va primero), Formatear y Documentación (`docs`, encendido con
  `docs.open`, `onClick={docs.toggle}`). Hermano de `GraphqlDocsSplit` dentro del `EditorRailFrame`
  que pone `GraphqlEditor`.
- `GraphqlDocsSplit`: `lead` sale de `useEditorRailSide().farEdge`. Sigue siendo arrastrable y
  recuerda su ancho.
- `GraphqlOperation`: sus `children` pasan a ser lo primero de la barra; los dos usos de Realtime ponen
  ahí su envío. `GraphqlSections` de Request, el único que pasaba otra cosa (`SchemaImportButton`),
  escribe el árbol entero con ese botón dentro de `SchemaDocs`.
- Se borran `SchemaDocsRail.tsx`, `PaneRail.tsx` con su test y su línea del barril, `QueryTools`, el
  chevrón de la cabecera de la documentación y la clave `docsHide`.
- El panel Query de Request deja `RequestSectionBody`, como el Body en la fase 3.
- Actualizar `packages/graphql-editor/README.md`, su barril, `tests/support/draw-graphql-editor.tsx` y
  `tools/ui-lab/src/blocks/graphql/editor.tsx`.
- `docs/specs/mandor.md` §Diseño: en la viñeta de la barra, «la documentación de GraphQL se abre del
  lado contrario a la barra».
- **Tests.** `SplitPane`, `SplitHandle`, `split-axis` (arrastrar hacia la izquierda agranda la mitad
  que está al final), `GraphqlEditor`, `GraphqlOperation`, `GraphqlQueryEditors`, `SchemaDocs`,
  `graphql-sections`. En e2e `graphql-request.spec.ts` cierra con «Documentation», el mismo botón.

**No hacer.** Cambiar el contenido de la documentación ni el autocompletado.

**Cierre.** `npm run ci:verify` y `npm run ci:local`. Con las dos apps abiertas: barra a la derecha y a
la izquierda, la query no pierde el cursor ni el deshacer al cambiar de lado o abrir la
documentación; en árabe (`dir="rtl"`) la barra sigue en el lado físico elegido.

## Deudas

Ninguna todavía.
