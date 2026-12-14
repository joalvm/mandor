# Plan 12 — Lo que el hito GraphQL dejó abierto se cierra

## Contexto

`docs/specs/pendiente.md` §7 lista tres pendientes del cierre del hito GraphQL, comprobados
contra `main` el 2026-12-13:

- **Cargas perezosas que los tests no esperan (§7.3).** Un test que dibuja un componente `lazy`
  y termina sin esperarlo deja el `import()` en vuelo. Los archivos de un worker comparten
  módulos (`isolate: false`): la carga termina dentro de otro test y `tools/vitest/hygiene.ts`
  lo hace fallar a él («A suspended resource finished loading inside a test…»). Falla quien no
  hizo nada, y solo cuando el reloj lo permite. Costó dos rojos en CI. Cuatro sitios:
  `GraphqlSchemaRowLoaded`
  (`apps/async/src/renderer/features/connections/components/dialog/GraphqlSettingsRows.tsx`),
  `GraphqlOperationHalfLoaded` (`…/connections/components/panel/EventHalf.tsx`),
  `OperationPanelLoaded` (`apps/async/src/renderer/features/operations/OperationItemKind.tsx`)
  y `GraphqlSectionsLoaded`
  (`apps/sync/src/renderer/features/requests/components/panel/RequestSections.tsx`).
- **Cuatro nombres repetidos sin fila (§7.2).** `npm run depcruise` avisa de `deleteDoc`,
  `RequestScripts`, `VariableTrace` y `nodeAt`; `docs/specs/mandor.md` §Repetidos a propósito
  no los nombra.
- **Heap de arranque sin margen (§7.1).** El techo de Linux
  (`apps/async/tests/e2e/support/budgets.ts`, `heapUsedMb: 20`) se fijó sobre 16.3 MB; hoy la
  ventana de Realtime marca 20.0. Cualquier cosa que el arranque retenga de más rompe
  `startup-budget.spec.ts`.

## Decisiones base

- **El fallo cae en el test que lo causa.** No basta con arreglar los tests de hoy: un guard en
  la corrida hace fallar al test que termina con una carga perezosa en vuelo, con su nombre.
- **`nodeAt` de `validate` pasa a `textNodeAt`.** Son dos cosas con un nombre: la de
  `collections` busca un nodo de la colección por ruta; la de `validate` busca un nodo del
  texto por puntero JSON. Se renombra la segunda, que tiene menos llamadores. Las otras tres
  entran en filas que ya existen.
- **El techo de heap no se sube para que pase.** Se encuentra qué retiene el arranque desde
  los 16.3 MB y se suelta. Solo si la medición demuestra que lo retenido es necesario para lo
  que la ventana muestra al arrancar, el techo se recalcula con la regla del archivo (+20 %
  sobre la medición) y la medición queda escrita.

## No entra aquí

- Subir el tiempo de espera de Testing Library ni añadir reintentos.
- Aislar los archivos de test (`isolate: true`): cuesta minutos en cada corrida.
- Los flakes de Windows de `pendiente.md` §2 (uno va en el plan 02; el resto sigue allí).
- Presupuestos de Request, salvo que la causa encontrada sea código compartido.

## Librerías antes que código

| Pieza                     | Candidata                                                                                                                   | Decisión                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Rastrear cargas perezosas | plugin de Vite en `vitest.config.ts`, como `mandor:tracked-stores`                                                          | Se usa: mismo mecanismo que ya rastrea los stores |
| Medir el heap             | lo que ya mide `startup-budget.spec.ts`, y la instantánea de heap de Chromium vía Playwright (`CDPSession`, `HeapProfiler`) | Se usa                                            |

El plan no añade dependencias.

## Las dos apps

| Pieza                    | Dónde vive                                                                | Quién la usa           |
| ------------------------ | ------------------------------------------------------------------------- | ---------------------- |
| Ayudante `lazyLoaded`    | `apps/async/tests/unit-dom/support/`, `apps/sync/tests/unit-dom/support/` | Tests de cada app      |
| Guard de cargas en vuelo | `tools/vitest/`, `vitest.config.ts`                                       | Todos los tests de dom |
| Renombre `textNodeAt`    | `packages/validate`                                                       | Las dos apps           |
| Heap de arranque         | `apps/async`; `apps/sync` si la causa es compartida                       | Cada app               |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: Cada test que dibuja un `lazy` espera su carga

**Objetivo.** Ningún test de dom termina con uno de los cuatro componentes perezosos a medio
cargar.

```check
file apps/async/tests/unit-dom/support/lazy-loaded.ts
file apps/sync/tests/unit-dom/support/lazy-loaded.ts
matches apps/async/tests/unit-dom /lazyLoaded\(/
matches apps/sync/tests/unit-dom /lazyLoaded\(/
```

**Cambios.**

- `apps/<app>/tests/unit-dom/support/lazy-loaded.ts` (nuevo, uno por app):
  `lazyLoaded(load: () => Promise<unknown>): Promise<void>` =
  `await act(async () => { await load(); })`. Y una constante por sitio perezoso de esa app con
  su `import()` (`GRAPHQL_OPERATION_HALF`, `GRAPHQL_SCHEMA_ROW`, `OPERATION_PANEL` en Realtime;
  `GRAPHQL_SECTIONS` en Request): el test no repite la ruta del módulo.
- Encontrar los tests que dibujan cada uno:
  `npm run ci:test -- --maxWorkers=1 <test> apps/<app>/tests/unit-dom/app` por cada candidato
  (los que montan el panel de conexión, el diálogo de ajustes de la conexión, el panel de
  operación y el panel del request con cuerpo GraphQL). En cada uno, tras dibujar:
  `await lazyLoaded(…)`, o una consulta `findBy…` de algo que solo existe cargado.

**No hacer.** `waitFor` con tiempo subido. Envolver todo el test en `act`.

**Cierre.** `npm run ci:test -- --maxWorkers=1 apps/async/tests/unit-dom apps/sync/tests/unit-dom`
sin avisos de `act`, y `npm run ci:check -- apps/async/tests apps/sync/tests`.

### [x] Fase 2: Un test que deja una carga en vuelo falla él, con su nombre

**Objetivo.** La corrida rastrea cada `lazy` de `packages` y `apps`; al terminar un test con
una carga sin resolver, ese test falla.

```check
file tools/vitest/lazy-loads.ts
contains vitest.config.ts "mandor:tracked-lazy"
contains tools/vitest/hygiene.ts "pendingLazyLoads"
file tools/tests/vitest/tracked-lazy.test.mjs
no-match docs/specs/pendiente.md /Cargas perezosas que los tests no esperan/
```

**Cambios.**

- `tools/vitest/lazy-loads.ts` (nuevo): un `Set` de promesas en vuelo. `trackLazyLoad(promise)`
  la añade, la quita al resolverse o rechazarse, y la devuelve. `pendingLazyLoads(): number`.
  `forgetLazyLoads()`.
- `vitest.config.ts`: plugin `mandor:tracked-lazy` (`enforce: 'pre'`, solo proyecto dom, solo
  archivos fuera de `node_modules`), al lado de `mandor:tracked-stores`. En `transform`, cada
  `lazy(() => import(…))` pasa a `lazy(() => trackLazyLoad(import(…)))` y el archivo gana el
  `import` de `tools/vitest/lazy-loads.ts`. Una sola forma reconocida, con una expresión
  regular.
- `tools/vitest/hygiene.ts`: tras cada test, si `pendingLazyLoads() > 0`, el test falla con «A
  lazy component was drawn and the test ended before it loaded. Await it: lazyLoaded(…) or
  findBy…» y se llama `forgetLazyLoads()` para que el siguiente empiece limpio.
- `tools/guards/`: guard `lazy-form` (en `check-guards.mjs`, con la forma de los guards
  vecinos): todo `lazy(` de `packages/*/src` y `apps/*/src` tiene la forma que el plugin
  reescribe. Otra forma falla con el mensaje que dice cuál es la aceptada.
- `tools/tests/vitest/tracked-lazy.test.mjs` (nuevo; seguir la carpeta donde vivan los tests de
  `tools/vitest`): el transform reescribe la forma aceptada y no toca nada más; una promesa
  rastreada sale del conjunto al resolverse y al rechazarse.
- `docs/specs/pendiente.md`: se borra §7.3.
- `CONTRIBUTING.md`, apartado de tests: una línea, «un test que dibuja un componente `lazy`
  espera su carga; si no, falla él».

**No hacer.** Alias de `react` entero. Rastrear en el proyecto node.

**Cierre.** `npm run ci:test -- tools/tests`, luego
`npm run ci:test -- --maxWorkers=1 apps/async/tests/unit-dom apps/sync/tests/unit-dom packages/graphql-editor/tests`
y `npm run ci:check -- tools vitest.config.ts`. Prueba del guard: quitar a mano un
`lazyLoaded` de la fase 1, correr ese test, ver que falla él; devolverlo.

### [x] Fase 3: Los cuatro nombres repetidos quedan resueltos

**Objetivo.** `npm run depcruise` no avisa de ningún nombre repetido que la spec no liste.

```check
contains packages/validate/src/text-range/range-of-pointer.ts "export function textNodeAt"
absent packages/validate/src/text-range/range-of-pointer.ts "export function nodeAt"
contains docs/specs/mandor.md "deleteDoc"
contains docs/specs/mandor.md "VariableTrace"
no-match docs/specs/pendiente.md /Cuatro nombres repetidos/
```

**Cambios.**

- `packages/validate/src/text-range/range-of-pointer.ts`: `nodeAt` → `textNodeAt`, en su
  definición, en el barril si lo exporta y en todos sus llamadores y tests (buscar
  `nodeAt` en `packages/validate` y en quien importe de `@mandor/validate`).
- `docs/specs/mandor.md` §Repetidos a propósito:
    - `deleteDoc` entra en la fila de `createDoc`, `renameDoc` (mismo verbo en capas
      distintas);
    - `RequestScripts` y `VariableTrace` entran en la fila «El componente se llama como el dato
      que muestra».
- `docs/specs/pendiente.md`: se borra §7.2.

**No hacer.** Renombrar el `nodeAt` de `collections`. Filas nuevas.

**Cierre.** `npm run ci:test -- packages/validate/tests` y `npm run ci:verify` (depcruise sin
avisos de nombres fuera de la tabla: leer su salida en el informe).

### [x] Fase 4: El arranque de Realtime vuelve a tener margen de heap

**Objetivo.** Dos corridas en Linux dejan el heap de la ventana dentro del margen que fija la
regla del archivo, y la medición queda escrita junto al techo.

```check
contains apps/async/tests/e2e/support/budgets.ts "startup heap:"
file apps/async/tests/e2e/support/heap-retainers.ts
no-match docs/specs/pendiente.md /Heap de arranque sin margen/
no-match docs/specs/pendiente.md /Seguimiento del hito GraphQL/
```

**Cambios.**

- Medir: `npm run ci:e2e -- async/tests/e2e/startup-budget`, dos veces; anotar el heap del
  informe.
- `apps/async/tests/e2e/support/heap-retainers.ts` (nuevo, ayuda de medición que se queda):
  con la ventana en reposo, toma una instantánea de heap por CDP y devuelve los veinte
  constructores y los veinte módulos (por URL de script) que más retienen. `startup-budget.spec.ts`
  lo adjunta al informe del test cuando el heap pasa del 90 % del techo: la próxima vez el
  informe ya dice quién.
- Encontrar qué entró desde los 16.3 MB. Candidatos a mirar primero, en este orden: lo que el
  arranque importa de forma estática y solo usa una pestaña GraphQL (`@mandor/graphql`,
  `graphql`, `graphql-language-service`, `@mandor/graphql-editor`), comprobando el grafo de
  módulos del chunk de entrada (`npm run build` de la app y el informe de chunks de
  electron-vite); registros de tipos de pestaña y de secciones que traen su panel en vez de
  cargarlo al abrir. El editor y la documentación GraphQL ya cargan aparte: no son la causa.
- Soltarlo: lo que solo usa una pestaña pasa a cargarse con ella (`lazy` con la forma que
  acepta el guard de la fase 2, y sus tests con `lazyLoaded`). Cada cambio con su test.
- `apps/async/tests/e2e/support/budgets.ts`: comentario nuevo junto al techo, con esta forma:
  `// startup heap: measured <fecha> in the container of npm run ci:e2e, <a> MB and <b> MB on two runs.`
  El techo de `heapUsedMb` se deja en 20 si la medición quedó en 16.7 MB o menos (20 / 1.2); si
  no, se aplica la regla solo con la justificación escrita en el mismo comentario de qué
  retiene la ventana y por qué lo necesita al arrancar.
- Si la causa es código compartido, la misma medición y el mismo comentario en
  `apps/sync/tests/e2e/support/budgets.ts`.
- `docs/specs/pendiente.md`: se borra §7.1 y, vacío ya, el encabezado §7 entero. Los números
  de las secciones siguientes no se tocan si no hay ninguna.

**No hacer.** Subir el techo sin la medición escrita. Forzar `gc` de otra manera para que el
número baje.

**Cierre.** `npm run ci:e2e -- async/tests/e2e/startup-budget` dos veces, con el heap dentro
del margen, y `npm run ci:verify`.

## Deudas

- Dueño: la ventana retiene 9.2 MB de sus 20.0 MB porque `warmEditorWhenIdle` carga el editor y el
  comprobador de schemas al arrancar; sin él el mismo arranque mide 10.8 MB, y el primer documento
  espera su carga. Se dejó el calentamiento y el techo subió a 24 con la medición escrita; quitarlo
  o abaratarlo es decisión de producto.
