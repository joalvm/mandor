# Plan 10 — El formato de workspace se publica como contrato abierto

## Contexto

Con los planes 08 y 09 el formato tiene tipos estrictos, JSON Schema, ejemplos, casos de
conformidad y un comando que valida. Todo vive dentro del repo
(`packages/interop-formats/contract/workspace/2.0.0/`). Nadie de fuera puede:

- apuntar su editor a una URL estable del schema (el `$id` ya nombra una que no existe);
- saber qué versión de cada app lee qué versión del formato;
- confiar en que el schema de una revisión no cambia después de publicado.

La web (`tools/site/build-site.mjs`, `site/pages/{en,es}/`) copia cuatro cosas
(`ASSETS = ['styles.css', 'fonts', 'shots', 'glyphs']`) y no tiene página del formato.

## Decisiones base

- **URL estable por revisión.** `…/schemas/workspace/2.0.0/workspace.schema.json`, igual al
  `$id`. La base es el sitio actual (`https://joalvm.github.io/mandor/`), decidido por el
  dueño (2026-12-13). Si el dueño mueve el
  sitio a un dominio propio, la revisión publicada sigue sirviéndose en la URL vieja y la
  siguiente revisión nace con la nueva.
- **Una revisión publicada no cambia nunca.** Sus archivos llevan suma SHA-256 versionada; un
  test falla si un byte difiere. Cambiar el contrato es publicar otra revisión.
- **Licencia de lo publicado: Apache-2.0** para el schema, los ejemplos y los casos de
  conformidad. La app sigue AGPL-3.0-only. Un schema que otros incrustan en sus herramientas no
  puede arrastrar copyleft: OpenAPI y AsyncAPI publican los suyos con Apache-2.0. Decidido
  por el dueño (2026-12-13).
- **El workflow de release no cambia.** `release` sale solo de `main` en verde, y verify ya
  comprueba en cada PR que el contrato está regenerado y que lo congelado no cambió. Un chequeo
  más ahí repetiría lo mismo y costaría minutos.
- **Abierto no es estándar.** La página dice qué es: el formato de intercambio de Mandor,
  documentado y validable. Sin comité, sin promesa de compatibilidad con terceros.

## No entra aquí

- Dominio propio para el sitio.
- Registrar el schema en SchemaStore: va a `docs/specs/pendiente.md`, depende de que la URL
  sea definitiva.
- Un tipo MIME registrado o una extensión de editor.
- SDKs o tipos generados para otros lenguajes.

## Librerías antes que código

| Pieza           | Candidata                                               | Decisión |
| --------------- | ------------------------------------------------------- | -------- |
| Sumas SHA-256   | `node:crypto`                                           | Se usa   |
| Copiar al sitio | `node:fs` (`cpSync`), como el resto de `build-site.mjs` | Se usa   |

El plan no añade dependencias.

## Las dos apps

| Pieza                | Dónde vive                                     | Quién la usa                          |
| -------------------- | ---------------------------------------------- | ------------------------------------- |
| Sumas de la revisión | `packages/interop-formats/contract/workspace/` | Test de congelado; el sitio           |
| Publicación          | `tools/site/`, `site/pages/{en,es}/`           | La web, para archivos de las dos apps |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: La revisión 2.0.0 queda congelada con sus sumas

**Objetivo.** Los archivos de la revisión llevan su licencia, su registro de cambios y sus
sumas; un test falla si alguno cambia.

```check
file packages/interop-formats/contract/workspace/2.0.0/SHA256SUMS
file packages/interop-formats/contract/workspace/2.0.0/LICENSE
file packages/interop-formats/contract/workspace/2.0.0/CHANGELOG.md
file packages/interop-formats/tests/mandor/contract/frozen-revision.test.ts
file packages/interop-formats/tests/mandor/contract/support/revision-sums.ts
```

**Cambios.**

- `contract/workspace/2.0.0/LICENSE`: texto de Apache-2.0.
- `contract/workspace/2.0.0/CHANGELOG.md`: «2.0.0 — First published revision of the workspace
  format, version 2.» y qué cubre.
- `tests/mandor/contract/support/revision-sums.ts` (nuevo): `revisionSums(dir): string`, una
  línea `suma  ruta` por archivo de la revisión (rutas relativas con `/`, orden alfabético, sin
  `SHA256SUMS`), el mismo formato que escribe `sha256sum`.
- `contract/workspace/2.0.0/SHA256SUMS`: escrito por `npm run contract` (se añade al script el
  test que lo mantiene con `toMatchFileSnapshot`) **solo mientras la revisión no está
  publicada**.
- `packages/schema/src/bundle/bundle-format.ts`: `PUBLISHED_CONTRACT_REVISIONS = ['2.0.0']`.
- `frozen-revision.test.ts` (nuevo): por cada revisión de `PUBLISHED_CONTRACT_REVISIONS`,
  `revisionSums` coincide con su `SHA256SUMS` **comparando, sin `toMatchFileSnapshot`**: `-u`
  no puede reescribir lo congelado. El mensaje de fallo dice: «A published revision never
  changes. Raise WORKSPACE_CONTRACT_REVISION and publish a new one.» Además: el `$id` de cada
  schema publicado contiene su revisión, y `WORKSPACE_CONTRACT_REVISION` es la última de la
  lista o una mayor.
- Finales de línea: `.gitattributes` fija LF para `packages/interop-formats/contract/**` si no
  lo cubre ya la regla general, o las sumas difieren en Windows.

**No hacer.** Añadir la revisión a la lista antes de tener todos sus archivos.

**Cierre.** `npm run contract` (host), `npm run ci:test -- packages/interop-formats/tests/mandor/contract`
y `npm run ci:check -- packages/interop-formats packages/schema`.

### [ ] Fase 2: El sitio sirve el schema en la URL de su `$id`

**Objetivo.** El build del sitio deja `schemas/index.json` y `schemas/workspace/2.0.0/` con
todos los archivos de la revisión, byte a byte.

```check
contains tools/site/build-site.mjs "schemas"
file tools/site/contract-files.mjs
file tools/tests/site/contract-published.test.mjs
contains .github/workflows/pages.yml "packages/interop-formats/contract/**"
```

**Cambios.**

- `tools/site/contract-files.mjs` (nuevo): lista las revisiones de
  `packages/interop-formats/contract/workspace/` y escribe en la salida
  `schemas/workspace/<revisión>/` (copia exacta) y `schemas/index.json`:
  `{ workspace: { latest: '2.0.0', revisions: [{ revision, formatVersion, schema, sums }] } }`
  con URLs absolutas sobre `SITE_URL`.
- `tools/site/build-site.mjs`: llama a `contract-files.mjs` después de copiar `ASSETS`.
- `.github/workflows/pages.yml`: `packages/interop-formats/contract/**` en los `paths` que
  disparan la publicación.
- `tools/tests/site/contract-published.test.mjs` (nuevo; mirar primero dónde viven los tests
  de `tools/site` y seguir esa carpeta): construye el sitio en una carpeta temporal; el schema
  publicado es idéntico al versionado; la ruta publicada es el final de su `$id`; `index.json`
  nombra cada revisión que existe; `SHA256SUMS` publicado verifica los archivos publicados.

**No hacer.** Minificar o reformatear el schema al copiar.

**Cierre.** `npm run ci:test -- tools/tests/site` y `npm run ci:check -- tools/site tools/tests`.
A mano: `node tools/site/build-site.mjs --out site/out` y abrir
`site/out/schemas/workspace/2.0.0/workspace.schema.json`.

### [ ] Fase 3: La web explica el formato en los dos idiomas

**Objetivo.** Una página por idioma dice qué es el formato, cómo validar un archivo, qué
versión lee cada app y bajo qué licencia se usa.

```check
file site/pages/en/open-format.html
file site/pages/es/open-format.html
contains site/pages/en/open-format.html "workspace.schema.json"
contains site/pages/en/docs.html "open-format"
contains site/pages/es/docs.html "open-format"
```

**Cambios.**

- `site/pages/{en,es}/open-format.html` (nuevos), con la estructura de las guías existentes
  (`cli-guide.html`):
    - qué es un archivo de workspace y qué lleva (y que los valores secretos nunca van dentro);
    - un ejemplo corto y enlaces a los dos ejemplos completos;
    - cómo validar: `mandor validate`, y la línea
      `# yaml-language-server: $schema=<URL>` para editores;
    - las tres numeraciones (formato, revisión del contrato, app) y qué cambia cada una;
    - tabla de compatibilidad: formato 1 → se lee, no se escribe; formato 2 → se lee y se
      escribe desde Mandor Request, Mandor Realtime y la CLI en sus versiones actuales (las
      versiones exactas se leen de `apps/*/package.json` al escribir la página);
    - qué pasa con una clave desconocida y con un archivo de un formato más nuevo;
    - licencia de schema, ejemplos y casos: Apache-2.0; la app, AGPL-3.0-only.
- `site/pages/{en,es}/docs.html`: enlace a la página nueva. `licenses.html`: una línea sobre la
  licencia del contrato.
- Si el build del sitio lista las páginas en algún índice (`tools/site/languages.mjs`,
  `page-source.mjs`), se añade ahí.

**No hacer.** Llamarlo estándar. Capturas nuevas.

**Cierre.** `npm run ci:test -- tools/tests/site` y `npm run ci:check -- tools/site site`. A
mano: construir el sitio y leer la página en los dos idiomas, con el enlace del schema
funcionando en local.

### [ ] Fase 4: La spec fija cómo cambia el contrato

**Objetivo.** `docs/specs/mandor.md` dice dónde vive el contrato, cómo se publica una revisión
nueva y qué no puede cambiar.

```check
contains docs/specs/mandor.md "PUBLISHED_CONTRACT_REVISIONS"
contains CONTRIBUTING.md "npm run contract"
contains docs/specs/pendiente.md "SchemaStore"
```

**Cambios.**

- `docs/specs/mandor.md` §Publicación o §Web, apartado «Formato publicado»: carpeta del
  contrato, URL, las tres numeraciones, la regla de congelado y los pasos de una revisión
  nueva: subir `WORKSPACE_CONTRACT_REVISION`, `npm run contract`, escribir su `CHANGELOG.md`,
  añadirla a `PUBLISHED_CONTRACT_REVISIONS`, actualizar la tabla de compatibilidad de la web.
- `CONTRIBUTING.md`: `npm run contract` junto a los otros generados, y la regla «una revisión
  publicada no se edita».
- `docs/specs/pendiente.md`: una línea, «Registrar el schema del formato en SchemaStore cuando
  la URL del sitio sea definitiva».

**No hacer.** Tocar `release.yml`.

**Cierre.** `npm run ci:verify`.

## Deudas

Ninguna todavía.
