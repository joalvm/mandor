# Plan 09 — Main recibe solo lo que la cola de GitHub ya probó, y ningún workflow confía en un tag

## Contexto

Lectura contra `b0f4c34c` (2026-12-17).

- `ci.yml` y `qa.yml` corren solo en `pull_request` (`ci.yml:18-20`, `qa.yml:3-7`). La cabecera de
  `ci.yml` (líneas 3-4) dice que `main` exige rama al día. Es falso desde el 2026-12-17: se apagó
  (`strict: false`) para que los PR se acumulen. Hoy cada PR se fusiona con su propio CI y nada
  prueba la combinación de dos PR fusionados seguidos. Un choque aparece en el CI del PR siguiente.
- `main` exige seis checks por nombre: `verify (ubuntu-latest)`, `verify (windows-latest)`,
  `e2e (ubuntu-latest)`, `e2e (windows-latest)`, `e2e (macos-latest)` y `contribution rules`.
    - Cada nombre necesita su job agregador (`verify-linux`, `e2e-windows`, `e2e-macos`).
    - No hay matrices: un job de matriz saltado no informa su nombre (`ci.yml:11-13`).
- La cola de fusión nativa de GitHub prueba el resultado exacto de la fusión antes de que llegue a
  `main`. Lo hace una vez, sin repetir CI en `main` y sin actualizar cada PR. Solo existe en repos
  de organización, y `joalvm/mandor` es de cuenta personal (`owner.type: User`).
- Las actions remotas van por tag:
    - `actions/checkout@v7` (22 usos) y `actions/setup-node@v7` (19).
    - `actions/download-artifact@v8` (7) y `actions/upload-artifact@v7` (5).
    - `actions/attest-build-provenance@v4` (2) y las tres de Pages en `pages.yml`.

    Un tag se puede mover a otro commit: es lo que pasó con `tj-actions/changed-files` en marzo de 2025.

- `persist-credentials: false` solo aparece en `pages.yml:49`. Los demás checkouts dejan el token
  en `.git/config` del runner.
- Ya está bien, y se conserva:
    - token por defecto de solo lectura y Actions sin poder aprobar PR (ajustes del repo);
    - `timeout-minutes` en cada job (`tools/tests/ci/workflows.test.mjs:35`);
    - concurrencia con cancelación;
    - release con environment `release` y aprobación.
- 64 archivos nombran a `joalvm`, en cuatro clases:
    - **Repo:** `github.com/joalvm/mandor`, `repos/joalvm/mandor`, `--repo joalvm/mandor`,
      `npx skills add joalvm/mandor`, el valor por defecto de `tools/publish/release-plan.mjs:241` y
      `<code>joalvm/mandor</code>` en `site/pages/*/install.html`.
    - **Web:** `joalvm.github.io/mandor/`, con `SITE_URL` en `tools/site/build-site.mjs:18`, el
      `homepage` de `apps/*/src/main/host-options.ts` y `apps/*/package.json`, y los enlaces de `site/`,
      `skills/`, `apps/cli/README.md` y `apps/cli/skill/`.
    - **Contratos publicados:** el `$id` de `packages/interop-formats/contract/workspace/1.0.0`,
      `1.1.0` y `1.1.1`, `WORKSPACE_SCHEMA_ID` (`packages/schema/src/bundle/bundle-format.ts:24`) y
      su test, más las sumas que avalan cada revisión (`SHA256SUMS` y `frozen-revision.test.ts`).
    - **Personales:** `.github/FUNDING.yml`, `maintainer` en `apps/*/electron-builder.yml:91`, el
      enlace de patrocinio de `tools/publish/release-changes.mjs:23` y el contacto de `CODE_OF_CONDUCT.md:13`.
- Las betas instaladas buscan actualizaciones en
  `https://github.com/joalvm/mandor/releases/download/<app>-feed` (`apps/*/electron-builder.yml:12`).
  Tras una transferencia, GitHub redirige las URL del repo mientras nadie vuelva a crear
  `joalvm/mandor`. Pages no se redirige.
- `npm publish` firma la procedencia del paquete (`release.yml:409-427`). npm exige que el
  `repository.url` de `apps/cli/package.json` (hoy `git+https://github.com/joalvm/mandor.git`)
  coincida con el repo del workflow que publica.

Fuentes: [Fowler, CI](https://martinfowler.com/articles/continuousIntegration.html) («Every push to
mainline should trigger a build»), [GitHub, merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue),
[CI de Rust](https://forge.rust-lang.org/infra/docs/rustc-ci.html) (los jobs del PR son un
subconjunto de los de la cola), [GitHub, seguridad de Actions](https://wellarchitected.github.com/library/application-security/recommendations/actions-security/),
[OpenSSF Scorecard](https://github.com/ossf/scorecard/blob/main/docs/checks.md),
[GitHub, transferir un repo](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository).

## Decisiones base

- **Cola nativa de GitHub, en la organización `usemandor`.** Prueba lo que entra, una vez, sin
  terceros. Mergify queda fuera porque pide escritura en contenido, workflows y Actions: un tercero
  dentro de la cadena que publica apps con autoactualización. El nombre es el mismo del scope de npm
  `@usemandor/cli`.
- **El PR corre un subconjunto de lo que corre la cola, nunca algo que la cola no corra.** Es la
  regla del CI de Rust: un PR no puede fallar en algo que la cola dejaría pasar.
    - El PR corre Linux.
    - La cola corre Linux, Windows y macOS, según el alcance de `tools/ci/changed-scope.mjs`.
    - La etiqueta `ci:full` pide en el PR lo mismo que correrá la cola.
- **Un check requerido por workflow: `gate` (`ci.yml`) y `contribution rules` (`qa.yml`).**
    - `gate` espera a todos los jobs y falla si alguno terminó en `failure` o `cancelled`. `skipped`
      vale, porque lo decidió la condición del job.
    - Así se pueden añadir, renombrar o repartir jobs sin tocar la protección, y las matrices vuelven a
      servir.
- **La web y los esquemas nuevos viven en `https://usemandor.com/`.** El dominio es del proyecto, no
  del dueño del repo, y se verifica en la organización para que nadie tome el subdominio.
- **Todo esquema se reedita en `usemandor.com`, y `joalvm.github.io` no sirve nada.**
    - `WORKSPACE_SCHEMA_ID` pasa a `https://usemandor.com/schemas/workspace/<revisión>/workspace.schema.json`.
    - El `$id` de `1.0.0` y `1.1.0` (publicados) y de `1.1.1` (aún sin publicar) pasa al mismo host.
      Sus bytes cambian solo en ese valor.
    - Cada `CHANGELOG.md` publicado dice que se reeditó en la dirección nueva y que nada más cambió.
      Las sumas que avalan las revisiones se reescriben una vez, con su sha256 fijado en
      `frozen-revision.test.ts`.
    - Ningún lector compara el `$id` ni lee el `$schema` de un archivo de workspace (una clave que
      el contrato no lista se ignora), así que ningún archivo que hoy se lee deja de leerse. Lo que
      deja de responder es la dirección vieja del esquema, que solo un editor consulta.
- **Las actions van por SHA completo de commit, con la versión en un comentario.** Dependabot
  (`.github/dependabot.yml:32`) ya sube las actions y mantiene ese comentario.
- **zizmor vigila los workflows dentro de `contribution rules`.** Cubre acciones sin fijar,
  credenciales persistidas, permisos excesivos, inyección en plantillas y caché envenenada. Una
  regla propia no repite eso.
- **Ninguna corrida de CI en `main`.** La cola ya probó el árbol exacto que llega.

## No entra aquí

- Acelerar pruebas, lint y e2e: plan 10.
- Que el PR corra solo las pruebas afectadas (`vitest --changed`). El plan 10 deja las unitarias
  repartidas. Si aun así tardan más de 5 min, se escribe un plan.
- CodeQL. Scorecard lo puntúa como SAST; es un plan aparte si el usuario lo pide.

## Librerías antes que código

| Pieza                                  | Candidata                                                                                   | Decisión                                                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Cola de fusión                         | GitHub merge queue · Mergify · Trunk · Graphite                                             | GitHub: nativa y sin tercero. Las otras piden escritura en el repo.                                                                  |
| Análisis de seguridad de los workflows | `zizmorcore/zizmor-action` v0.9.2 (2026-11-24, MIT), sobre zizmor v1.33.1 (2026-11-22, MIT) | Entra.                                                                                                                               |
| Medida externa de las prácticas        | `ossf/scorecard-action` v2.6.0 (2026-11-19, Apache-2.0)                                     | Entra, semanal.                                                                                                                      |
| Subir el SARIF de Scorecard            | `github/codeql-action/upload-sarif` (MIT)                                                   | Entra. Es la vía que documenta Scorecard.                                                                                            |
| Check agregado                         | `re-actors/alls-green` v1.3.0 (2026-08-22, BSD-3-Clause)                                    | No entra: un tercero con el token del job para diez líneas que `ci.yml` ya escribe tres veces. Queda un solo paso propio, en `gate`. |
| Fijar por SHA                          | `pinact`, `ratchet`, `frizbee`                                                              | No entra: se hace una vez con `gh api` y luego lo mantiene Dependabot.                                                               |

Ninguna dependencia de npm nueva.

## Las dos apps

| Pieza                         | Dónde vive                        | Quién la usa       |
| ----------------------------- | --------------------------------- | ------------------ |
| `homepage` en `usemandor.com` | `apps/*/src/main/host-options.ts` | Realtime y Request |
| URL del feed de actualización | `apps/*/electron-builder.yml`     | Realtime y Request |

El resto es infraestructura del repo y no toca código de las apps.

## Criterios de entrada

No nace ningún paquete.

### [x] Fase 1: Las actions van por SHA, ningún checkout guarda el token y zizmor lo vigila

**Objetivo.** Ni un tag movido ni un token olvidado en disco llegan a un job, y el PR que vuelva a
meter uno falla en `contribution rules`.

```check
no-match .github /uses:\s+[a-z0-9-]+\/[a-z0-9./-]+@v[0-9]/
contains .github/workflows/ci.yml "persist-credentials: false"
contains .github/workflows/qa.yml "zizmorcore/zizmor-action@"
file .github/zizmor.yml
file .github/workflows/scorecard.yml
contains tools/tests/ci/workflows.test.mjs "persist-credentials"
```

**Cambios.**

- Cada `uses:` remoto de `.github/workflows/*.yml` y `.github/actions/*/action.yml` pasa a
  `owner/repo@<sha de 40> # vX.Y.Z`.
    - El SHA es el del commit de la última release de la major que se usa hoy:
      `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`. Ese endpoint devuelve el commit también
      cuando el tag es anotado.
    - Las actions locales (`./.github/actions/*`) no cambian.
- Cada `actions/checkout` lleva `with: persist-credentials: false`. Hoy ningún workflow empuja con
  `git`: `git grep "git push" .github` no encuentra nada. Si al ejecutar aparece uno, ese checkout
  conserva las credenciales y lleva encima un comentario con el motivo.
- `.github/zizmor.yml` exige hash para toda action remota:

    ```yaml
    rules:
        unpinned-uses:
            config:
                policies:
                    '*': hash-pin
    ```

- `qa.yml`: un paso tras el checkout con `zizmorcore/zizmor-action@<sha> # v0.9.2` y
  `advanced-security: false`. Así un hallazgo falla el job en lugar de ir a Code Scanning. El job ya
  tiene `contents: read`, y no se le añade ningún permiso.
- `.github/workflows/scorecard.yml` nace así:
    - corre los lunes (`schedule`) y a mano (`workflow_dispatch`); nunca en PR ni en push;
    - permisos: `permissions: {}` arriba, y en su único job `contents: read`, `actions: read`,
      `security-events: write` e `id-token: write`;
    - pasos: checkout (sin credenciales), `ossf/scorecard-action` con `publish_results: true` y
      `results_format: sarif`, y `github/codeql-action/upload-sarif`;
    - `timeout-minutes: 10`.
- `tools/tests/ci/workflows.test.mjs` recorre todos los workflows y las actions locales y afirma
  dos cosas:
    - todo `uses:` remoto lleva SHA de 40 hexadecimales y comentario de versión;
    - todo `actions/checkout` lleva `persist-credentials: false`.

    zizmor lo hace en GitHub; este test lo adelanta al `verify` local. También se ajusta el caso
    `audits on a schedule…` para que admita Scorecard.

**No hacer.** Tocar los disparadores ni los nombres de los jobs: es la fase 2.

**Cierre.**

- `npx prettier --write .github tools/tests/ci`.
- `npm run ci:test -- tools/tests/ci/workflows.test.mjs`.
- En el PR, `contribution rules` en verde con zizmor sin hallazgos.
- Tras fusionar: `gh workflow run scorecard.yml` y comprobar que la corrida termina en verde.

### [x] Fase 2: El CI corre igual en la cola que en el PR y responde con un solo check

**Objetivo.** Con la cola encendida, cada entrada recibe la misma corrida que recibe hoy un PR. La
protección deja de nombrar jobs y espera solo `gate` y `contribution rules`.

```check
contains .github/workflows/ci.yml "merge_group:"
contains .github/workflows/qa.yml "merge_group:"
contains .github/workflows/ci.yml "name: gate"
contains tools/ci/changed-scope.mjs "merge_group"
contains tools/ci/reused-checks.mjs "merge_group"
absent .github/workflows/ci.yml "requires branches to be up to date"
```

**Cambios.**

- `ci.yml`:
    - `on:` añade `merge_group: types: [checks_requested]` junto a `pull_request`.
    - La cabecera se reescribe: la cola prueba la fusión exacta, el PR es un subconjunto de la cola y
      `gate` es el único check requerido.
- El paso `scope` de `tests-linux`, en `merge_group`, recibe:
    - base `${{ github.event.merge_group.base_sha }}` y head `${{ github.event.merge_group.head_sha }}`;
    - ni número de PR ni etiquetas (`QA_LABELS='[]'`);
    - `CI_EVENT=${{ github.event_name }}`.
- `tools/ci/changed-scope.mjs`: con `CI_EVENT=merge_group` toma la base y el head del evento, no lee
  etiquetas y no llama a `reused-checks`.
- `tools/ci/reused-checks.mjs`: con `merge_group` devuelve vacío, porque la cola prueba un árbol que
  ninguna corrida anterior vio. Cada uno de estos dos comportamientos lleva su caso en
  `tools/tests/ci/changed-scope.test.mjs` y `tools/tests/ci/reused-checks.test.mjs`.
- Job `gate` (`name: gate`):
    - `needs:` todos los demás jobs de `ci.yml`, `if: always()`, `runs-on: ubuntu-latest` y
      `timeout-minutes: 2`;
    - un paso `node -e` que lee `${{ toJSON(needs) }}` desde una variable de entorno y sale con 1 si
      algún `result` es `failure` o `cancelled`, nombrando el job.
- `qa.yml`:
    - `on:` añade `merge_group`.
    - Los pasos de rama y título llevan `if: github.event_name == 'pull_request'`. En la cola ya
      quedaron validados: el squash usa el título del PR y `edited` lo vuelve a validar.
    - zizmor corre en los dos eventos.
- `tools/tests/ci/ci-workflow.test.mjs`: `runs on a pull request to main and on nothing else` pasa a
  afirmar `pull_request` a `main` y `merge_group`, y nada más. Nace un caso: `gate` necesita todos los
  jobs y corre siempre.
- `tools/tests/ci/workflows.test.mjs`: `reserves the checks for pull requests targeting main` admite
  `merge_group` en `ci.yml` y `qa.yml`.
- Los agregadores `verify-linux`, `e2e-windows` y `e2e-macos` siguen vivos: la protección todavía los
  nombra hasta el cierre de esta fase.

**No hacer.** Dejar de correr Windows o macOS en el PR, o borrar los agregadores: es la fase 4.

**Cierre.**

- `npm run ci:test -- tools/tests/ci/ci-workflow.test.mjs tools/tests/ci/workflows.test.mjs tools/tests/ci/changed-scope.test.mjs tools/tests/ci/reused-checks.test.mjs`.
- El PR muestra `gate` en verde.
- Tras fusionar, y solo con el sí del usuario (es un ajuste de seguridad): los checks requeridos
  pasan a `gate` y `contribution rules`.

    ```bash
    gh api -X PATCH repos/joalvm/mandor/branches/main/protection/required_status_checks \
      -F strict=false -f 'contexts[]=gate' -f 'contexts[]=contribution rules'
    ```

### [x] Fase 3: El repo vive en `usemandor/mandor` y la web en `usemandor.com`

**Objetivo.** El repo cuelga de una organización, que es lo que permite la cola. La web responde en
un dominio que no depende de quién sea el dueño del repo, y sus esquemas están en él. Nada de lo
ya publicado que hoy funciona deja de funcionar: ni los feeds de actualización ni los enlaces
viejos del repo.

```check
no-match apps /joalvm\/|joalvm\.github/
no-match packages /joalvm\//
no-match tools /joalvm\/|joalvm\.github/
no-match site /joalvm/
no-match skills /joalvm/
contains tools/site/build-site.mjs "https://usemandor.com/"
contains apps/cli/package.json "git+https://github.com/usemandor/mandor.git"
contains packages/schema/src/bundle/bundle-format.ts "https://usemandor.com/schemas/workspace/"
contains packages/interop-formats/contract/workspace/1.0.0/CHANGELOG.md "Re-issued at usemandor.com"
contains packages/interop-formats/contract/workspace/1.1.0/CHANGELOG.md "Re-issued at usemandor.com"
```

**Antes del commit, el usuario, en este orden.** El agente no crea cuentas ni toca ajustes de
cuentas.

1. Crear la organización `usemandor` en el plan gratuito y exigir 2FA a sus miembros.
2. Verificar `usemandor.com` en la organización (Settings → Pages → Add a domain), con el registro
   TXT `_github-pages-challenge-usemandor.usemandor.com` que GitHub indique. El TXT se queda en el
   DNS.
3. En GoDaddy, `usemandor.com`, con las IP de la
   [guía de GitHub](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site):
    - `A @`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`;
    - `AAAA @`: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`,
      `2606:50c0:8003::153`;
    - `CNAME www`: `usemandor.github.io`.

    Se borra el `A @` de estacionamiento de GoDaddy y no se crea ningún comodín (`*`).

4. Transferir `joalvm/mandor` a `usemandor` (Settings → Transfer). No se vuelve a crear nunca
   `joalvm/mandor`: borraría las redirecciones de las que dependen los feeds.
5. En `usemandor/mandor`, Settings → Pages: dominio `usemandor.com` y «Enforce HTTPS» en cuanto el
   certificado esté listo.
6. En la cuenta de npm, si `@usemandor/cli` publica con trusted publishing, el editor confiado pasa a
   `usemandor/mandor` y a `release.yml`.

Hasta que este commit se despliegue, `usemandor.com` sirve el sitio construido para el prefijo
`/mandor/`, con los enlaces de recursos rotos.

**Cambios (un commit, en el repo ya transferido).**

- **Repo.** `joalvm/mandor` pasa a `usemandor/mandor` en:
    - `apps/*/electron-builder.yml` (`publish.url`) y `apps/cli/package.json` (`repository`, `bugs`,
      `homepage`): npm compara el `repository.url` con el repo del workflow que publica, así que
      es exactamente `git+https://github.com/usemandor/mandor.git`;
    - `apps/cli/src/cli/usage.ts`, `apps/cli/README.md` y `skills/README.md`;
    - `packages/prefs/src/components/dialog/AboutSection.tsx` y `packages/host/tests/update/*`;
    - `tools/publish/*.mjs`, `tools/site/*.mjs` y `.github/workflows/release.yml` (solo el texto de
      la URL: la fase 1 y la 2 reescriben ese archivo);
    - `site/layout.html`, `site/pages/*/*.html` y `README*.md`;
    - los tests que afirman esas URL (`apps/*/tests/unit-node/packaging.test.ts`,
      `apps/cli/tests/unit-node/*`, `tools/tests/publish/*`, `tools/tests/site/*`,
      `tools/tests/published-skills.test.mjs`, `packages/prefs/tests/AboutSection.test.tsx`).
- **Web.** `https://joalvm.github.io/mandor/` pasa a `https://usemandor.com/`, con el ancla que lleve:
    - `SITE_URL` (`tools/site/build-site.mjs`): la raíz deja de ser `/mandor/`, y `writeMissing`
      la deriva de la URL, así que la 404 y el selector de idioma parten de `/`;
    - `homepage` de `apps/*/src/main/host-options.ts` y `apps/*/package.json`, con sus tests;
    - enlaces de `README*.md`, `apps/cli/README.md` y `apps/cli/skill/mandor/references/*.md`.
- **Esquemas.** Todos en `usemandor.com`:
    - `WORKSPACE_SCHEMA_ID` y su test (`packages/schema/tests/bundle/bundle-format.test.ts`);
    - el `$id` de `workspace.schema.json` en `1.0.0`, `1.1.0` y `1.1.1`: es el único valor que
      cambia en esos archivos;
    - `CHANGELOG.md` de `1.0.0` y `1.1.0`: una sección «Re-issued at usemandor.com» que lo dice y
      afirma que nada más cambió. `1.1.1` no la lleva: nunca se publicó en la dirección vieja;
    - `SHA256SUMS` de las tres revisiones, y el sha256 de la lista de `1.0.0` y `1.1.0` en
      `PUBLISHED_SUMS_DIGEST` (`frozen-revision.test.ts`), que ahora exige el `$id` exacto en
      `usemandor.com`;
    - `tools/site/contract-files.mjs` no cambia: sirve cada revisión en
      `schemas/workspace/<revisión>/` desde la raíz y `schemas/index.json` lista esas direcciones,
      que coinciden con el `$id` (lo prueba `tools/tests/site/contract-published.test.mjs`).
- **No cambian**, porque son de la persona y no del repo: `.github/FUNDING.yml`, `maintainer` de
  `apps/*/electron-builder.yml`, el enlace de patrocinio (`tools/publish/release-changes.mjs`,
  `README*.md`) y el contacto de `CODE_OF_CONDUCT.md`.
- `docs/specs/mandor.md` dice tres cosas:
    - §Publicación: el repo, la web y el dominio, y que `joalvm/mandor` no se vuelve a crear;
    - §Web: el sitio está en `usemandor.com`, en la raíz;
    - §Formato publicado: la dirección de cada revisión y que `1.0.0` y `1.1.0` se reeditaron una
      vez en el dominio nuevo, con sus sumas fijadas de nuevo.

**No hacer.** Crear nada en `joalvm.github.io`, volver a crear `joalvm/mandor` ni tocar los archivos
de la persona.

**Cierre.**

- `npm run ci:verify`, y el PR en verde en `usemandor/mandor`.
- Tras fusionar y desplegar Pages, cada uno de estos responde 200 con el contenido esperado:
    - `curl -sIL https://usemandor.com/` y `curl -sIL https://usemandor.com/es/`, con los recursos
      (`styles.css`, `fonts/`) también en 200;
    - `curl -s https://usemandor.com/schemas/workspace/1.1.0/workspace.schema.json | jq -r '."$id"'`:
      da su propia URL, y lo mismo con `1.0.0`;
    - `curl -sIL https://github.com/joalvm/mandor/releases/download/request-feed/beta.yml`: termina en
      200 desde `usemandor/mandor`.
- Lo heredado sigue en pie: `gh api repos/usemandor/mandor/environments --jq '.environments[].name'`
  incluye `release`; los checks requeridos siguen siendo `gate` y `contribution rules`; y
  `gh api repos/usemandor/mandor/actions/permissions/workflow` sigue en `read`, sin aprobar PR.
- En los checkouts locales:
  `git remote set-url origin https://github.com/usemandor/mandor.git`.

### [x] Fase 4: La cola manda: el PR corre lo rápido y la cola corre todo

**Objetivo.** El PR responde con Linux. Al pulsar «Merge when ready», la cola prueba la fusión exacta
con todos los sistemas, y `main` solo recibe lo que pasó.

```check
file .github/rulesets/main.json
contains .github/rulesets/main.json "merge_queue"
absent .github/workflows/ci.yml "verify-linux:"
contains .github/workflows/ci.yml "ci:full"
contains tools/tests/ci/ci-workflow.test.mjs "subset of the merge queue"
contains CONTRIBUTING.md "merge queue"
```

**Cambios.**

- `ci.yml`:
    - Los jobs de Windows y macOS añaden a su condición actual
      `(github.event_name == 'merge_group' || contains(<etiquetas leídas por scope>, 'ci:full'))`.
      `changed-scope.mjs` ya lee las etiquetas en vivo y expone la salida `full`.
    - Se borran `verify-linux`, `e2e-windows` y `e2e-macos`: ningún check requerido los nombra. Sus
      dependientes leen `needs.tests-linux.outputs` y `needs.checks-linux.result` directamente, y
      Windows y macOS siguen esperando a que pase Linux.
- `tools/tests/ci/ci-workflow.test.mjs`, caso `every job of a pull request is a subset of the merge
queue`: ningún job de `ci.yml` puede correr en `pull_request` y no en `merge_group`. Los casos que
  nombran los agregadores se reescriben contra `gate`.
- `.github/rulesets/main.json` (ruleset de `main`, la fuente; se aplica con `gh api`):
    - `merge_queue`: `merge_method: SQUASH`, `grouping_strategy: ALLGREEN`, `max_entries_to_build: 5`,
      `min_entries_to_merge: 1`, `max_entries_to_merge: 5`,
      `min_entries_to_merge_wait_minutes: 1` y `check_response_timeout_minutes: 60`;
    - `required_status_checks`: `gate` y `contribution rules`, con
      `strict_required_status_checks_policy: false`;
    - `required_linear_history`, `non_fast_forward` y `deletion`.
- La protección clásica de `main` se borra una vez el ruleset está activo, para que una sola fuente
  mande.
- `CONTRIBUTING.md`: un PR se fusiona con «Merge when ready» y entra a la merge queue; la cola corre
  Windows y macOS. Si un fallo intermitente saca el PR de la cola, se vuelve a encolar. Esa prueba
  se caza con el workflow `flakes` y se arregla en su propio PR.
- `docs/specs/mandor.md` §Publicación (o la sección de CI que tenga) dice lo mismo, en una línea.
- `AGENTS.md` (local, fuera del repo), §GitHub: `main` con merge queue; un PR se fusiona encolándolo
  (`gh pr merge <n> --squash --auto` lo encola), nunca con squash directo.

**No hacer.** Añadir lotes de más de 5 ni reintentos automáticos en la cola. Un reintento automático
esconde lo intermitente.

**Cierre.**

- `npm run ci:test -- tools/tests/ci/ci-workflow.test.mjs`.
- Aplicar el ruleset, con el sí del usuario:
  `gh api -X POST repos/usemandor/mandor/rulesets --input .github/rulesets/main.json`.
- El PR de esta fase entra por la cola: `gh pr merge <n> --squash --auto`.
- `gh run list --event merge_group` muestra su corrida, y `main` avanza solo cuando `gate` pasa en
  ella.

## Deudas

- `npm run ci:verify` falla en `test` sobre `main` (`161b1715`), sin relación con este plan: la
  cobertura de ramas de `packages/runner/src/request/**` queda en 99,61 % y el suelo es 100 %. La
  rama sin cubrir está en `resolvedText` (`request-templates.ts`, línea 91). Falla igual en una rama
  que no toca `packages/runner`. Hay que cerrarla en un cambio propio antes de fiarse de verify.
