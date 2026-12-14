# Plan 11 — Copiar diagnóstico: reportar un fallo sin telemetría

## Contexto

Mandor no envía nada a nadie. Cuando algo falla, lo único que sabe qué pasó es `mandor.log`,
en la carpeta de datos de la app (`packages/host/src/runtime/start-host.ts:113-115`,
`packages/host/src/log/create-logger.ts`: un archivo, tope de 2 MiB, cada línea ya pasada por
`redact(message, sessionSecrets())`). Nada en la interfaz lo abre ni lo copia.

La sección «Acerca de» (`packages/prefs/src/components/dialog/AboutSection.tsx`) tiene «Copiar
información» (`aboutCopy`): versión, Electron, Chromium, Node, sistema y arquitectura. Sirve
para decir qué versión se usa; no dice qué falló.

El repo es público y no tiene plantilla de issue (`.github/ISSUE_TEMPLATE/` no existe). Quien
reporta escribe lo que recuerda.

## Decisiones base

- **Un botón más, «Copiar diagnóstico».** Copia al portapapeles: lo de «Copiar información»,
  idioma, canal de actualización y las últimas 200 líneas del log. «Copiar información» se
  queda: es lo corto para un chat.
- **Nada sale de la máquina.** El texto va al portapapeles. La persona lo lee y decide dónde lo
  pega. El botón lo dice.
- **Dos limpiezas al copiar.** Las líneas se vuelven a pasar por `redact` con los secretos de
  la sesión de ese momento (un secreto marcado después de escrita la línea también se quita), y
  la carpeta personal del usuario se cambia por `~`: su nombre de usuario no viaja en un
  reporte.
- **No se filtra nada más.** Una URL o un nombre de host en el log es dato del usuario: lo ve
  antes de pegar.
- **La interfaz no pinta rutas.** Ni la del log ni la de la carpeta de datos aparecen en
  pantalla.
- **Plantilla de issue en inglés**, como el resto de lo público del repo, con un campo para el
  diagnóstico.

## No entra aquí

- Telemetría, reporte automático de fallos, subir el log.
- Un visor del log dentro de la app o un botón «abrir carpeta».
- Cambiar qué se registra o el nivel del log.
- Diagnóstico desde la CLI: `mandor --version` y su salida de error ya van a la terminal.

## Librerías antes que código

| Pieza                | Candidata                              | Decisión                                              |
| -------------------- | -------------------------------------- | ----------------------------------------------------- |
| Quitar secretos      | `redact` de `@mandor/vars` (ya en uso) | Se usa                                                |
| Últimas líneas       | `node:fs/promises`                     | Se usa: el archivo tiene tope de 2 MiB, se lee entero |
| Portapapeles         | el camino que ya usa `aboutCopy`       | Se usa                                                |
| Formularios de issue | GitHub issue forms (`.yml`)            | Se usa: sin dependencia                               |

El plan no añade dependencias.

## Las dos apps

| Pieza                  | Dónde vive                                              | Quién la usa                 |
| ---------------------- | ------------------------------------------------------- | ---------------------------- |
| Texto del diagnóstico  | `packages/host/src/about/`                              | Las dos apps                 |
| Canal `appDiagnostics` | `packages/ipc/src/app/`                                 | Las dos apps                 |
| Botón y enlace         | `packages/prefs/src/components/dialog/AboutSection.tsx` | Las dos apps (misma sección) |

## Criterios de entrada

Ningún paquete nuevo.

### [x] Fase 1: El host compone el diagnóstico, limpio

**Objetivo.** Una función da el texto completo del diagnóstico a partir de la identidad de la
app y del log, sin secretos y sin la carpeta personal.

```check
file packages/host/src/about/diagnostics-text.ts
tested packages/host/src/about/diagnostics-text.ts
file packages/host/src/log/log-tail.ts
tested packages/host/src/log/log-tail.ts
```

**Cambios.**

- `packages/host/src/log/log-tail.ts` (nuevo): `logTail(file, lines): Promise<string[]>`. Lee
  el archivo y devuelve las últimas `lines` líneas no vacías. Archivo que no existe o que no se
  puede leer: lista vacía (no lanza).
- `packages/host/src/about/diagnostics-text.ts` (nuevo, sin Electron):
  `diagnosticsText(input): string` con
  `input = { about: AppAbout; language: string; channel: string; lines: readonly string[]; secrets: readonly string[]; home: string }`.
  Forma del texto: bloque de cabecera (`Mandor Request 0.1.0`, Electron, Chromium, Node,
  sistema, arquitectura, idioma, canal), una línea en blanco, `Last log lines (N):` y las
  líneas. Cada línea pasa por `redact(line, secrets)` y por el cambio de `home` a `~` (las dos
  formas de separador en Windows, `\` y `/`, sin distinguir mayúsculas en Windows). Sin
  líneas: `No log lines.`
- Tests en `packages/host/tests/about/diagnostics-text.test.ts` y
  `packages/host/tests/log/log-tail.test.ts`: un secreto presente en una línea no sale; la
  carpeta personal no sale en ninguna de sus formas; orden de las líneas; archivo ausente;
  archivo con menos de 200 líneas; archivo de 2 MiB (se leen solo las últimas).

**No hacer.** Canal de IPC (fase 2). Leer la generación anterior del log.

**Cierre.** `npm run ci:test -- packages/host/tests/about packages/host/tests/log` y
`npm run ci:check -- packages/host`.

### [x] Fase 2: La ventana puede pedir el diagnóstico

**Objetivo.** Existe el canal `appDiagnostics`, validado en los dos bordes, que contesta el
texto.

```check
file packages/ipc/src/app/app-diagnostics.ts
contains packages/ipc/src/channel/channels.ts "appDiagnostics"
contains packages/host/src/about/about.handlers.ts "appDiagnostics"
contains packages/host/src/preload/bridges/app-bridge.ts "diagnostics"
matches packages/host/tests/about /appDiagnostics/
```

**Cambios.**

- `packages/ipc/src/app/app-diagnostics.ts` (nuevo): `appDiagnosticsRequestSchema` (objeto
  vacío estricto, como `app-about.ts`) y `appDiagnosticsSchema` (`{ text: z.string() }`).
  Exportar en `packages/ipc/src/index.ts`; canal en `channels.ts`.
- `packages/host/src/about/about.handlers.ts`: `AboutHandlerDeps` gana
  `diagnostics: () => Promise<string>`; tercer `ipc.handle` con `checkedRequest`, igual que los
  dos existentes. Un fallo al componer contesta `failure('unknown', …)`.
- `packages/host/src/about/electron-about-deps.ts`: `diagnostics` junta `about()`, el idioma de
  la interfaz que main ya recibe, el canal de actualización, `logTail(<archivo del log>, 200)`,
  `sessionSecrets()` y `os.homedir()`. El logger se vacía antes (`flush()`): lo último que pasó
  tiene que estar.
- `packages/host/src/preload/bridges/app-bridge.ts`: `diagnostics()`. El doble del puente
  (`@mandor/host/testing` o donde viva el de `app`) gana el método.
- Tests: `packages/host/tests/about/about.handlers.test.ts` (contesta el texto; un payload
  inesperado se rechaza) y el test de tipos o de contrato del puente que ya exista para `about`.

**No hacer.** Mandar la ruta del log a la ventana.

**Cierre.** `npm run ci:test -- packages/host/tests packages/ipc/tests` y
`npm run ci:check -- packages/host packages/ipc`.

### [x] Fase 3: «Acerca de» copia el diagnóstico y enlaza a reportar

**Objetivo.** En las dos apps, «Acerca de» tiene «Copiar diagnóstico» y un enlace «Reportar un
problema».

```check
contains packages/prefs/src/components/dialog/AboutSection.tsx "aboutCopyDiagnostics"
contains packages/i18n/src/lang/en/preferences.json "aboutCopyDiagnostics"
contains packages/i18n/src/lang/es/preferences.json "aboutCopyDiagnostics"
contains packages/i18n/src/lang/en/preferences.json "aboutReport"
matches packages/prefs/tests /aboutCopyDiagnostics|Copy diagnostics/
```

**Cambios.**

- `AboutSection.tsx`: junto a «Copiar información», un botón secundario «Copiar diagnóstico».
  Al pulsar pide `diagnostics()` al puente y lo escribe en el portapapeles por el mismo camino
  que `aboutCopy`; confirma con el mismo «Copiado». Si el puente contesta fallo, el aviso
  normal de error de la app. Debajo, una línea de ayuda (`aboutDiagnosticsHint`).
- En `AboutLinks`, un tercer enlace «Reportar un problema» (`aboutReport`) al selector de
  issues del repo, abierto igual que `aboutWebsite`.
- `packages/i18n/src/lang/{en,es}/preferences.json`:
    - `aboutCopyDiagnostics`: «Copy diagnostics» / «Copiar diagnóstico»;
    - `aboutDiagnosticsHint`: «Version, system and the last lines of the log. Secret values are
      removed. Nothing is sent: read it before you share it.» / «Versión, sistema y las últimas
      líneas del log. Los valores secretos se quitan. No se envía nada: léelo antes de
      compartirlo.»;
    - `aboutReport`: «Report a problem» / «Reportar un problema».
    - `npm run i18n`.
- Tests en `packages/prefs/tests/` (jsdom, con el doble del puente): el botón pide el
  diagnóstico y lo deja en el portapapeles; el fallo muestra aviso y no copia; el enlace tiene
  su nombre accesible.

**No hacer.** Mostrar el texto del diagnóstico en un diálogo. Entrada nueva en el menú de la
app.

**Cierre.** `npm run ci:test -- packages/prefs/tests` y
`npm run ci:check -- packages/prefs packages/i18n`. Con `npm run dev:sync` y
`npm run dev:async`: Ajustes → Acerca de → Copiar diagnóstico, pegar en un editor y leer.

### [x] Fase 4: El repo recibe el reporte con forma, y un e2e prueba que no sale un secreto

**Objetivo.** Hay plantilla de issue con campo de diagnóstico; un e2e marca un secreto, provoca
una línea de log y comprueba que el diagnóstico copiado no lo contiene.

```check
file .github/ISSUE_TEMPLATE/bug.yml
file .github/ISSUE_TEMPLATE/config.yml
file apps/sync/tests/e2e/copy-diagnostics.spec.ts
contains docs/specs/mandor.md "Copiar diagnóstico"
no-match docs/specs/pendiente.md /Diagnóstico sin telemetría/
```

**Cambios.**

- `.github/ISSUE_TEMPLATE/bug.yml`: formulario con: app (desplegable: Mandor Request, Mandor
  Realtime, CLI), qué pasó, pasos, qué esperabas, y «Diagnostics» (`textarea` con
  `render: text`, con la nota «Settings → About → Copy diagnostics. Read it first: it is
  yours.»).
- `.github/ISSUE_TEMPLATE/config.yml`: `blank_issues_enabled: true`.
- `apps/sync/tests/e2e/copy-diagnostics.spec.ts` (nuevo): entorno con una variable secreta de
  valor reconocible; un request a un puerto cerrado que la usa en una cabecera (deja línea en
  el log); Ajustes → Acerca de → Copiar diagnóstico; el portapapeles (leído desde main con
  `clipboard.readText` vía `electronApp.evaluate`) contiene la versión de la app y no contiene
  el valor del secreto ni la carpeta personal. Realtime monta la misma sección: lo cubre el
  test de `packages/prefs`.
- `docs/specs/mandor.md`: en el apartado de «Acerca de» o de seguridad, «Copiar diagnóstico:
  qué lleva, qué se quita, y que nada se envía».
- `docs/specs/pendiente.md`: se borra la fila «Diagnóstico sin telemetría».

**No hacer.** Plantillas para petición de función o pregunta.

**Cierre.** `npm run ci:e2e -- sync/tests/e2e/copy-diagnostics` y `npm run ci:verify`.

## Deudas

Ninguna todavía.
