# Plan 10 — El PR responde en menos de diez minutos sin quitar ni un caso de prueba

## Contexto

Medido en la corrida de CI `49952574811` (PR 42, 2026-12-17) y en `npm run ci:verify` de `dc17cad2`.

| Tramo                                   | Hoy                | Dónde se va                                                           |
| --------------------------------------- | ------------------ | --------------------------------------------------------------------- |
| Camino crítico del PR                   | ~23 min            | `tests and build` (6,9 min), y luego `e2e (ubuntu-latest)` (16,0 min) |
| `e2e (ubuntu-latest)`                   | 957 s              | Las dos apps una tras otra en una máquina, con `workers: 1`           |
| `e2e async/sync` en Windows y macOS     | 616–692 s cada una | 45 specs en Realtime y 40 en Request, con un worker                   |
| `lint`                                  | 238 s              | `tools/lint.mjs` lanza ESLint en ~40 workspaces, uno detrás de otro   |
| `typecheck`                             | 68 s               | Ya en paralelo, con TypeScript 7 nativo (`tools/typecheck.mjs`)       |
| Vitest `dom`                            | 238 s              | El 56 % del tiempo es montar el entorno jsdom, no correr pruebas      |
| Vitest con cobertura (`node-core*`)     | 127 s              | Un archivo solo, `conformance/broken-input.test.ts`, tarda 102 s      |
| `verify (windows-latest)` (`test:node`) | 335 s              | Toda la suite de node en una sola máquina                             |
| `format:check`                          | 30 s               | Prettier relee los ~5000 archivos en cada corrida                     |

- Los e2e esperan al build, y el build va detrás de todas las pruebas unitarias en el mismo job
  (`ci.yml`, job `tests-linux`, paso `npm run verify:tests-build`). Ese build tarda 13 s.
- Archivos de prueba que pasan de 10 s en Linux:
    - `packages/interop-formats/tests/conformance/broken-input.test.ts` (102 s): 7 formatos × entradas
      × 40 variantes, todo en un archivo, y por eso en un solo worker.
    - `packages/shell/tests/components/group-grid/GroupGridDrag.test.tsx` (24,5 s).
    - `packages/host/tests/origin/origin-runtime-leftovers.test.ts` (15,7 s).
    - `packages/host/tests/import/read-in-worker.test.ts` (14,6 s).
    - `apps/cli/tests/unit-node/mcp/operation-tools.test.ts` (14,3 s), `message-tools.test.ts`
      (12,6 s) y `delete-tool.test.ts` (11,9 s). En Windows, dos de ellos agotaron el `hookTimeout`
      de 30 s en la corrida `50117312732` del PR 41: su `beforeEach` monta en cada caso un proceso
      MCP, dos repos y una semilla.
    - `packages/host/tests/conflict/resolve-conflict.test.ts` (14,0 s).
    - `packages/script/tests/api/script-types-of.test.ts` (13,4 s).
    - `packages/host/tests/sync/sync-step.test.ts` (12,2 s), `sync-step-merge.test.ts` (12,1 s) y
      `merge-divergence.test.ts` (11,9 s).
    - `packages/runner/tests/script/run-on-worker.test.ts` (10,4 s).
- Nadie ve estos números salvo bajando el log: el tiempo crece PR a PR sin que nadie lo note.

Fuentes:

- [Fowler, «Keep the Build Fast»](https://martinfowler.com/articles/continuousIntegration.html):
  build de commit de diez minutos.
- [Vitest, Improving Performance](https://vitest.dev/guide/improving-performance): coste del entorno
  DOM, `vitest doctor` y `--shard`.
- [Playwright, Sharding](https://playwright.dev/docs/test-sharding).
- [ESLint, multihilo](https://eslint.org/blog/2025/08/multithread-linting/).
- [typescript-eslint, lint tipado](https://typescript-eslint.io/troubleshooting/typed-linting/).

## Decisiones base

- **Meta: el camino crítico del PR baja de 10 min**, que es la regla de diez minutos de XP que cita
  Fowler. Se mide con el resumen de la fase 1, y cada fase escribe su número antes y después en el
  cuerpo del commit.
- **Ningún caso se quita, se salta ni se abrevia.** Se gana con paralelismo, montajes compartidos y
  menos trabajo repetido. Un archivo partido conserva todos sus casos: `Tests  N passed` da el mismo N
  antes y después.
- **Las máquinas se reparten el trabajo** con `--shard` de Vitest y, en los e2e, con un reparto
  propio por segundos (`tools/workspace/e2e-parts.mjs`): el `--shard` de Playwright corta por número
  de tests y dejaba los specs de memoria, pocos tests de minutos, en una sola máquina. Cada parte
  paga su `npm ci` (~1 min) y gana más de lo que paga.
- **El build va en su propio job, el primero.** Los e2e arrancan en cuanto hay build, sin esperar
  las pruebas unitarias.
- **El entorno DOM se elige por medida.** `vitest doctor` compara las configuraciones sobre la
  suite real. Se cambia solo si gana al menos un 25 % y todo sigue verde sin tocar ninguna prueba.
- **Lint y typecheck no se cachean entre corridas.** La caché de ESLint solo mira el archivo: con
  reglas tipadas, cambiar un tipo en otro archivo no la invalida y daría un verde viejo. Prettier sí
  se cachea: su resultado depende solo del archivo, la versión y la configuración.

## No entra aquí

- La cola de fusión, el check `gate` y Windows y macOS solo en la cola: plan 09. Este plan necesita
  su fase 2, porque reparte jobs con matrices y solo `gate` las deja ser requeridas.
- Turborepo con caché remota: pide una cuenta de Vercel o un token, y Vitest corre la suite entera
  desde un solo runner a propósito.
- Referencias de proyecto (`tsc -b`) para el typecheck: son 68 s fuera del camino crítico una vez
  repartido el lint, y exigen `composite` y emitir declaraciones en cada paquete.
- Que el PR corra solo las pruebas afectadas: se decide en el plan 09 con los números de este.

## Librerías antes que código

| Pieza              | Candidata                                                                     | Decisión                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repartir unitarias | `vitest --shard` (vitest 5.1.2, MIT, ya instalado)                            | Entra.                                                                                                                                                  |
| Repartir e2e       | `playwright test --shard` (@playwright/test 1.66.0, Apache-2.0, ya instalado) | Entra solo en la idea: el reparto es por segundos, porque su `--shard` corta por número de tests.                                                       |
| Elegir entorno DOM | `vitest doctor` (vitest 5.1.2)                                                | Entra, como medida. `happy-dom` solo entra si `doctor` lo elige: se lee su versión del registro en esa fase.                                            |
| Lint en paralelo   | `eslint --concurrency` (ESLint 10.17.0)                                       | No entra: reparte archivos de un solo workspace, y aquí son ~40 workspaces. Repartir workspaces entre procesos es lo que ya hace `tools/typecheck.mjs`. |
| Caché de formato   | `prettier --cache --cache-strategy content` (prettier 3.10.2)                 | Entra.                                                                                                                                                  |
| Caché de Electron  | `actions/cache` y la variable `electron_config_cache` de `@electron/get`      | Entra.                                                                                                                                                  |
| Resumen de tiempos | reporter `json` de Vitest y `$GITHUB_STEP_SUMMARY`                            | Entra. El script que lo resume es propio: ningún reporter da los archivos más lentos en una tabla.                                                      |

Ninguna dependencia de npm nueva, salvo `happy-dom` si la fase 3 lo elige por medida.

## Las dos apps

No toca código de las apps. Los e2e de Realtime y Request se reparten igual, con el mismo número de
partes.

## Criterios de entrada

No nace ningún paquete. `tools/workspace/worker-pool.mjs` entra porque tiene dos consumidores reales:
`tools/lint.mjs` y `tools/typecheck.mjs`.

### [x] Fase 1: Cada corrida dice dónde se le fue el tiempo

**Objetivo.** El resumen de cada job de pruebas muestra el tiempo de cada gate y los 15 archivos más
lentos. Lo que crece se ve en el PR que lo hizo crecer.

```check
file tools/ci/test-timings.mjs
file tools/tests/ci/test-timings.test.mjs
contains tools/verify.mjs "GITHUB_STEP_SUMMARY"
contains .github/workflows/ci.yml "test-timings.mjs"
```

**Cambios.**

- `tools/verify.mjs`: si existe `GITHUB_STEP_SUMMARY`, al terminar añade una tabla Markdown con cada
  paso y su duración. Su caso va en `tools/tests/ci/verify.test.mjs`.
- `tools/ci/test-timings.mjs` (nace): lee uno o varios JSON del reporter `json` de Vitest y escribe
  en `GITHUB_STEP_SUMMARY`, o en la salida si no está, dos cosas:
    - una tabla con los 15 archivos más lentos (proyecto, ruta y segundos);
    - el total por proyecto.

    Su test es `tools/tests/ci/test-timings.test.mjs`, con un JSON de ejemplo.

- `ci.yml`, job `tests-linux`:
    - Vitest corre con `--reporter=default --reporter=json --outputFile.json=.vitest/<proyecto>.json`.
      En `package.json` nace `test:ci`, que es `test` con esos dos reporters; `test` no cambia.
      `.vitest/` entra en `.gitignore`.
    - Un paso `if: always()` corre `node tools/ci/test-timings.mjs .vitest/*.json`.

**No hacer.** Repartir nada: esta fase solo mide.

**Cierre.**

- `npm run ci:test -- tools/tests/ci/test-timings.test.mjs tools/tests/ci/verify.test.mjs`.
- En el PR, el resumen de `tests and build` muestra las dos tablas. Su total es la línea base de las
  fases que siguen.

### [x] Fase 2: Los e2e no esperan a las unitarias y se reparten por app y por partes

**Objetivo.** El build sale en ~2 min. Cada app corre en dos máquinas en paralelo, en los tres
sistemas, y el job de e2e más largo de Linux baja de 6 min.

```check
contains .github/workflows/ci.yml "name: build (ubuntu-latest)"
absent .github/workflows/ci.yml "Both apps run back to back"
contains .github/actions/e2e/action.yml "MANDOR_E2E_SHARD"
file tools/workspace/e2e-parts.mjs
contains .github/actions/e2e/action.yml "electron_config_cache"
contains tools/ci/changed-scope.mjs "shard"
```

**Cambios.**

- `ci.yml`:
    - Nace el job `build-linux` (`name: build (ubuntu-latest)`, `timeout-minutes: 10`). Hace checkout,
      corre el paso `scope` (se mueve aquí desde `tests-linux`, con sus salidas), `npm ci
--ignore-scripts` y `npm run build`, y sube el artefacto `build`.
    - `tests-linux` pasa a `name: tests (ubuntu-latest)` y corre `npm run test:ci`. `tools/verify.mjs`
      gana los alcances `tests` y `build`; `tests-build` sigue siendo la suma de los dos para
      `ci:verify`.
    - Los e2e (`e2e-linux`, `e2e-windows-*` y `e2e-macos-*`) pasan a tres jobs con matriz, uno por
      sistema. Cada uno tiene `needs: build-linux` y
      `strategy.matrix: ${{ fromJSON(needs.build-linux.outputs.e2e-<sistema>) }}` con
      `fail-fast: false`, y corre `if:` la lista no está vacía.
    - Los nombres son `e2e ${{ matrix.app }} ${{ matrix.shard }}/2 (<sistema>)`. Windows y macOS
      conservan además la condición de etapa que les dé el plan 09.
- `tools/ci/changed-scope.mjs` publica `e2e-linux`, `e2e-windows` y `e2e-macos` como listas JSON de
  `{ app, shard }`, con dos partes por app.
    - Salen de las mismas reglas de alcance y reutilización de hoy: una app que no toca un sistema no
      aparece en su lista.
    - Sus casos van en `tools/tests/ci/changed-scope.test.mjs`.
- `.github/actions/e2e/action.yml`:
    - Nace la entrada `shard` (por defecto `1/1`), que llega en `MANDOR_E2E_SHARD` a
      `npm run e2e -w apps/<app>`. El `playwright.config.ts` de la app lo lee (`e2eConfigOf`) y
      corre los archivos que `tools/workspace/e2e-parts.mjs` da a esa parte: el `--shard` de
      Playwright corta por número de tests, y los specs de memoria, pocos tests de minutos, caían
      todos en la segunda mitad (Request 2/2: 443 s contra 175 s de la primera).
    - `electron_config_cache: ${{ runner.temp }}/electron`, con `actions/cache` sobre esa ruta. La
      clave es `electron-${{ runner.os }}-` más el hash de `package-lock.json`.
    - Se quita la entrada `app: both`: cada job lleva una sola app.
- `tools/tests/ci/e2e-action.test.mjs`, `per-app-e2e-workflow.test.mjs` y `ci-workflow.test.mjs`
  afirman la forma nueva:
    - el build en su propio job;
    - una app y una parte por job;
    - la caché de Electron;
    - ninguna lista de e2e reutiliza otra cosa que lo que ya reutiliza hoy.

**No hacer.**

- Subir `workers` de Playwright: varias ventanas de Electron en una máquina comparten foco y
  portapapeles (`ci.yml`, comentario de `e2e-windows-async`).
- Repartir las unitarias: es la fase 3.

**Cierre.**

- `npm run ci:test -- tools/tests/ci`.
- En el PR, el resumen de tiempos y la lista de jobs muestran el build antes de 3 min y cada e2e de
  Linux por debajo de 6 min.
- En `ci:local`, `npm run ci:e2e` sigue corriendo las dos apps completas.

### [x] Fase 3: Las unitarias se reparten entre máquinas y el entorno DOM cuesta menos

**Objetivo.** Las unitarias de Linux terminan en menos de 4 min de punta a punta. La cobertura corre
aparte. `verify (windows-latest)` reparte sus pruebas de node en dos máquinas.

```check
contains tools/ci/docker-ci.mjs "doctor"
contains .github/workflows/ci.yml "--shard=${{ matrix.shard }}/3"
contains .github/workflows/ci.yml "name: coverage (ubuntu-latest)"
contains .github/workflows/ci.yml "--shard=${{ matrix.shard }}/2"
```

**Cambios.**

- `tools/ci/docker-ci.mjs`: nace el modo `doctor` (`['npx', 'vitest', 'doctor']`), y en
  `package.json` el script `ci:doctor`. Su caso va en `tools/tests/ci/local-ci.test.mjs`.
- Medida: `npm run ci:doctor -- --project=dom` y `npm run ci:doctor -- --project=node`. La tabla que
  devuelve va al cuerpo del commit.
    - Si una configuración (`vmThreads`, `happy-dom`, u otra que proponga) baja el proyecto al menos
      un 25 % y la suite entera queda verde sin editar pruebas, se aplica en `vitest.config.ts`.
    - Si ninguna cumple, `vitest.config.ts` no cambia y el commit lo dice.
- `ci.yml`:
    - `tests-linux` pasa a matriz `shard: [1, 2, 3]`, con
      `name: tests ${{ matrix.shard }}/3 (ubuntu-latest)`, y corre
      `npx vitest run --project=dom* --project=node --project=node-isolated --shard=${{ matrix.shard }}/3`
      con los reporters de la fase 1.
    - Nace `coverage-linux` (`name: coverage (ubuntu-latest)`), que corre
      `npx vitest run --coverage --project=node-core*`, la segunda mitad de `npm run test`, con sus
      umbrales.
    - `verify-windows` pasa a matriz `shard: [1, 2]` y corre
      `npx vitest run --project=node* --shard=${{ matrix.shard }}/2`.
    - Cada parte publica su tabla de tiempos.
- `package.json`: `test` y `test:node` no cambian. Local sigue siendo una sola corrida.
- `tools/tests/ci/ci-workflow.test.mjs`: las partes suman la suite entera. Los proyectos de las
  partes, más los de `coverage`, cubren los de `npm run test`.

**No hacer.**

- Mezclar cobertura en las partes: los umbrales se miden sobre `node-core*` entero.
- Tocar pruebas para que pasen en otro entorno.

**Cierre.**

- `npm run ci:test -- tools/tests/ci tools/tests/workspace`.
- `npm run ci:verify` completo, porque cambia `vitest.config.ts` si `doctor` lo eligió.
- En el PR, la parte más lenta de `tests` baja de 4 min y `coverage` de 3 min.

### [x] Fase 4: Ningún archivo de prueba pasa de 10 s, con los mismos casos

**Objetivo.** El archivo más lento ya no marca el final de su corrida. Los de la lista del contexto
bajan de 10 s en Linux y los MCP dejan de rozar el `hookTimeout` en Windows.

```check
no-file packages/interop-formats/tests/conformance/broken-input.test.ts
file packages/interop-formats/tests/conformance/support/broken-input-cases.ts
file packages/interop-formats/tests/conformance/broken-input-openapi.test.ts
file packages/interop-formats/tests/conformance/broken-input-mandor.test.ts
```

**Cambios.**

- **Antes de tocar nada**, guardar la cuenta de casos de cada archivo de la lista: la línea
  `Tests  N passed` de `npm run ci:test -- <ruta>`. Al terminar se repite con las rutas nuevas y N
  tiene que ser el mismo.
- `broken-input.test.ts` se parte en un archivo por carpeta de `ALL_FORMATS` (`openapi`,
  `asyncapi`, `postman`, `insomnia`, `bruno`, `har` y `mandor`): `broken-input-<carpeta>.test.ts`.
    - Cada uno llama a `describeBrokenInputs(entry)` de `support/broken-input-cases.ts`, que recibe
      todo lo que hoy está arriba del archivo: `VARIANTS = 40`, `RESAVED`, `inputsOf` y `outcomeOf`.
    - El caso `is named for every format of the package` va al archivo de `mandor`.
    - Vitest reparte archivos entre workers, no casos: partirlo es lo que lo paraleliza.
- Los demás archivos de la lista. Primero se mide en qué se va el tiempo de un caso, en una corrida
  de prueba sin commitear; luego se aplica, en este orden, la primera regla que corresponda:
    1. El montaje que no cambia entre casos (procesos, repos sembrados, workers) se hace una vez por
       archivo en `beforeAll`. Cada caso recibe una copia de la plantilla preparada (`cpSync` de la
       carpeta), en lugar de repetir `git init` y la semilla. Así salen
       `apps/cli/tests/unit-node/mcp/*-tool*.test.ts` con `startCliFixture` y `initRepo`.
    2. Una espera por reloj real pasa a `vi.useFakeTimers()` con la misma secuencia de avances.
    3. Si el tiempo está repartido entre casos independientes, el archivo se parte por `describe`,
       con su ayuda compartida en `support/` del mismo directorio de tests.
- Ningún `testTimeout` ni `hookTimeout` sube para hacer pasar algo.

**No hacer.** Bajar `VARIANTS`, quitar entradas o fusionar casos.

**Cierre.**

- `npm run ci:test -- <cada ruta tocada>`: la línea `Tests  N passed` da el mismo N que antes.
- `npm run ci:verify`.
- En el PR, la tabla de la fase 1 no muestra ningún archivo de 10 s o más en Linux.

### [x] Fase 5: El lint corre en paralelo y el formato solo relee lo que cambió

**Objetivo.** El job `checks (ubuntu-latest)` baja de 7,3 min a menos de 4.

```check
file tools/workspace/worker-pool.mjs
file tools/tests/workspace/worker-pool.test.mjs
contains tools/lint.mjs "runPool"
contains tools/typecheck.mjs "runPool"
contains package.json "prettier --check --cache --cache-strategy content ."
```

**Cambios.**

- `tools/workspace/worker-pool.mjs` (nace): `runPool(jobs, size)` corre funciones asíncronas con un
  techo de concurrencia y devuelve sus resultados en el orden de entrada. Su test es
  `tools/tests/workspace/worker-pool.test.mjs`: orden conservado, techo respetado y un fallo que no
  corta a los demás.
- `tools/typecheck.mjs`: su pool propio (`checkAll`) pasa a `runPool`, sin cambiar lo que hace.
- `tools/lint.mjs`: cada workspace es un trabajo de `runPool`.
    - Cada uno es un proceso con `execFile`, como en `typecheck.mjs`, y su salida se imprime entera y
      en orden al terminar.
    - El tamaño es
      `Math.max(1, Math.min(availableParallelism(), Math.floor(totalmem() / 4 GiB)))`, porque cada
      ESLint tipado arma su programa y `checks-linux` le da 4 GiB de heap.
    - Sigue fallando con la lista de workspaces con problemas.
- `package.json`: `format:check` pasa a
  `prettier --check --cache --cache-strategy content .`, y `format` a
  `prettier --write --cache --cache-strategy content .`.
- `ci.yml`, job `checks-linux`: `actions/cache` sobre `node_modules/.cache/prettier`, con la clave
  `prettier-` más el hash de `package-lock.json` y de `.prettierrc*` y `.prettierignore`.

**No hacer.**

- `eslint --cache`: con reglas tipadas da verdes viejos (decisión base).
- Quitar reglas, archivos o workspaces del lint.

**Cierre.**

- `npm run ci:test -- tools/tests/workspace/worker-pool.test.mjs`.
- `npm run ci:verify`; su línea `[verify] done lint` baja de 238 s.
- En el PR, `checks (ubuntu-latest)` por debajo de 4 min, y el camino crítico del resumen por
  debajo de 10 min.

## Deudas

Ninguna todavía.
