# Plan 02 — QUERY es un método más de Request, y al elegirlo Mandor avisa que es nuevo

## Contexto

`QUERY` es un método HTTP que lee como `GET` y lleva body como `POST`: es seguro e idempotente. Ya es
estándar: [RFC 10008](https://www.rfc-editor.org/rfc/rfc10008.html), junio de 2026, Proposed Standard.
Lo que falta es adopción: muchos servidores, proxies y firewalls no lo conocen y contestan 405 o 501.

Hoy Request ya puede enviarlo, pero a ciegas. `METHOD_PATTERN`
(`packages/schema/src/request/request-methods.ts`) acepta cualquier palabra en mayúsculas, y `undici`
lo manda con su body: comprobado contra un servidor local, responde 200. Lo que no funciona:

- El selector no lo ofrece: hay que escribirlo en «Otro…».
- No tiene color: `METHOD_TONES` (`MethodMark.tsx`) lo pinta como texto gris.
- Un envío cortado dice que el servidor **pudo aplicar el cambio**, porque `READING_METHODS`
  (`packages/runner/src/request/writes-of.ts`) solo conoce GET, HEAD y OPTIONS. Es falso: QUERY no
  cambia nada.
- OpenAPI lo pierde en los dos sentidos: `HTTP_METHODS`
  (`packages/interop-formats/src/openapi/http-methods.ts`) no lo tiene. Al exportar sale como «no se
  puede escribir»; al importar, la operación `query` de un documento 3.2 se guarda como dato suelto.
- Nadie avisa que el servidor puede no entenderlo.

## Decisiones base

- **El aviso dice la verdad de hoy**: es estándar y es nuevo. No dice que esté sin aprobar.
- **El aviso no bloquea.** Es un aviso flotante que sale al elegir QUERY. El request se guarda y se
  envía igual. Con `key` fija: elegirlo dos veces no apila dos avisos.
- **Sale solo al elegirlo en la app.** Ni al abrir un request que ya es QUERY, ni al importar, ni al
  pegar un curl: ahí la persona ya decidió.
- **QUERY lee.** Cuenta como lectura en todo lo que Mandor diga de un envío cortado.
- **Verde azulado (`teal`)** para su marca: es el único tono libre de la rampa que no se confunde con
  otro método.
- **OpenAPI sale en 3.2.0 solo si el documento lleva una operación QUERY.** La 3.1 no tiene cómo
  decirla y un validador la rechaza; la 3.2 la escribe como `query`. Sin QUERY sigue saliendo 3.1.0:
  cambiar la versión de todos los documentos rompería a quien los lee con herramientas de 3.1.
- **`Content-Type` no se agrega a la fuerza.** El RFC pide que el servidor rechace un QUERY sin él;
  Mandor ya lo pone según el tipo de body, y quien lo quita quiere probar eso.

## Ajuste de la revisión · fase 2

**El aviso sale una vez por sesión de ventana.** Quien ya lo leyó no necesita leerlo en cada
pestaña. La primera vez que se elige QUERY en una ventana, avisa; las siguientes, no, hasta
reabrir la app. La marca vive en memoria, en un store de ventana: nada en disco, ninguna
preferencia. Las excepciones de apertura, importación y curl siguen igual. No hay otra superficie
de ayuda: el detalle del método ya está en el aviso y en la documentación.

## No entra aquí

- Escribir params como JSON: es el [plan 03](03-params-como-json.md).
- GraphQL sobre QUERY: la especificación de GraphQL sobre HTTP no lo define.
- `additionalOperations` de OpenAPI 3.2, que admite cualquier otro método propio: hoy esos métodos
  salen como «no se puede escribir» y así siguen.
- Guardar respuestas QUERY en caché, o leer `Accept-Query` para sugerir el tipo de body.

## Librerías antes que código

Ninguna dependencia nueva ni actualizada.

| Pieza                      | Candidata                                      | Decisión                                                                   |
| -------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| Enviar QUERY con body      | `undici` (ya instalado)                        | Sirve como está                                                            |
| Leer y validar OpenAPI 3.2 | `@readme/openapi-parser` 12.0.0 (ya instalado) | Sirve como está: acepta `query` en 3.2.0 y la rechaza en 3.1.0, comprobado |
| Aviso                      | `useToast` de `@mandor/ui`                     | Entra el que ya existe                                                     |

## Las dos apps

| Pieza                | Dónde vive                       | Quién la usa                               |
| -------------------- | -------------------------------- | ------------------------------------------ |
| El método y su color | `packages/schema`, `packages/ui` | Request y la CLI; Realtime no tiene método |
| Lectura o escritura  | `packages/runner`                | Request y la CLI                           |
| OpenAPI              | `packages/interop-formats`       | Request                                    |
| Aviso                | `apps/sync`                      | Request                                    |

Realtime queda fuera por la fila «Item de colección» de la tabla de diferencias de
[`mandor.md`](../../specs/mandor.md): su mensaje no tiene destino ni método.

## Criterios de entrada

Ningún paquete, capa ni dependencia nueva.

### [x] Fase 1: QUERY se elige de la lista, tiene su color y cuenta como lectura

**Objetivo.** Elegir QUERY es un clic, se reconoce en el árbol, la pestaña y la barra, y un envío
cortado no dice que pudo cambiar algo.

```check
contains packages/schema/src/request/request-methods.ts "'QUERY'"
contains packages/schema/tests/request/request-methods.test.ts "'QUERY'"
contains packages/ui/src/components/indicator/MethodMark.tsx "text-text-method-query"
contains packages/ui/src/styles/semantic.css "--text-method-query"
contains packages/ui/src/styles/semantic-dark.css "--text-method-query"
contains packages/ui/src/styles/index.css "--color-text-method-query"
contains packages/ui/src/styles/token-color-values.ts "text-method-query"
contains packages/runner/src/request/writes-of.ts "'QUERY'"
contains packages/runner/tests/request/writes-of.test.ts "'QUERY'"
contains packages/transport-sync/tests/redirect/redirected-request-method.test.ts "'QUERY'"
contains docs/specs/mandor.md "GET, HEAD, OPTIONS y QUERY"
```

**Cambios.**

- `request-methods.ts`: `'QUERY'` al final de `STANDARD_METHODS`, después de OPTIONS.
- `MethodMark.tsx`: `QUERY: 'text-text-method-query'`. Sin forma corta: cinco letras caben.
- Token `--text-method-query`: `--primitive-teal-light-11` en `semantic.css`; `--primitive-teal-dark-11`
  en los dos bloques de `semantic-dark.css`; alias `--color-text-method-query` en `index.css`;
  `npm run tokens`.
- `writes-of.ts`: QUERY entra en `READING_METHODS`.
- `redirected-request.ts` no cambia: 301, 302, 307 y 308 conservan método y body, y 303 pasa a GET,
  que es lo que pide el RFC. Se agrega el caso al test para fijarlo.
- `docs/specs/mandor.md`, donde dice «un método fuera de GET, HEAD y OPTIONS»: pasa a «GET, HEAD,
  OPTIONS y QUERY».
- ui-lab: QUERY en `components/address-bar/peticion.tsx` y `components/method-mark/tonos.tsx`.

**No hacer.** El aviso (fase 2).

**Cierre.** `npm run ci:check -- packages/schema packages/ui packages/runner packages/transport-sync`.
Con Request abierto, claro y oscuro: QUERY se distingue de GET y de OPTIONS en el árbol.

### [x] Fase 2: Al elegir QUERY, un aviso dice que muchos servidores aún no lo atienden

**Objetivo.** Quien elige QUERY sabe, antes de enviar, por qué podría recibir un 405.

```check
contains apps/sync/src/renderer/features/requests/components/bar/RequestMethod.tsx "useToast"
tested apps/sync/src/renderer/features/requests/lib/query-notice.ts
contains packages/i18n/src/lang/es/requests.json "methodQueryNew"
contains packages/i18n/src/lang/en/requests.json "methodQueryNew"
contains packages/i18n/src/lang/es/requests.json "RFC 10008"
contains apps/sync/tests/unit-dom/features/requests/request-method.test.tsx "QUERY"
```

**Cambios.**

- `RequestMethod.tsx`: al pasar de otro método a `QUERY`, desde la lista o escrito en «Otro…»,
  `notify({ key: 'method-query', tone: 'info', title, detail })`. Elegir QUERY estando en QUERY no
  avisa. Tampoco avisa si la ventana ya avisó una vez: la marca es un booleano en un store de
  ventana que el setup de tests reinicia (`createStore` con
  `// store-scope: window — one notice per window session`, en
  `apps/sync/src/renderer/features/requests/lib/query-notice.ts`, con su test).
- Textos en `requests.json`:

    | Clave                  | es                                                                                                                        | en                                                                                                              |
    | ---------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
    | `methodQueryNew`       | QUERY es un método nuevo                                                                                                  | QUERY is a new method                                                                                           |
    | `methodQueryNewDetail` | Es estándar desde junio de 2026 (RFC 10008). Muchos servidores y proxies aún no lo atienden y pueden responder 405 o 501. | Standard since June 2026 (RFC 10008). Many servers and proxies do not support it yet and may answer 405 or 501. |

- `request-method.test.tsx`: avisa al elegirlo, avisa al escribirlo, no avisa al montar un request que
  ya es QUERY, no apila dos, y no avisa la segunda vez en la misma ventana (GET y de vuelta a QUERY,
  en otra pestaña).

**No hacer.** Un cartel fijo en el panel, una confirmación antes de enviar, ni un aviso tras la
respuesta: el 405 ya se lee solo.

**Cierre.** `npm run ci:test -- apps/sync/tests/unit-dom/features/requests/request-method.test.tsx` y
`npm run ci:check -- apps/sync packages/i18n`.

### [x] Fase 3: Un documento OpenAPI con QUERY entra y sale entero

**Objetivo.** Importar un OpenAPI 3.2 con operaciones `query` crea requests QUERY con su body, y
exportar una colección que los tiene escribe un documento 3.2.0 válido.

```check
contains packages/interop-formats/src/openapi/http-methods.ts "'query'"
contains packages/interop-formats/src/openapi/export/interop-to-document.ts "3.2.0"
contains packages/interop-formats/tests/openapi/http-methods.test.ts "'query'"
contains packages/interop-formats/tests/openapi/export/interop-to-document.test.ts "3.2.0"
contains packages/interop-formats/tests/openapi/import/map-operations.test.ts "QUERY"
file packages/interop-formats/tests/openapi/export/query-round-trip.test.ts
contains packages/interop-formats/README.md "3.2"
contains apps/sync/README.md "3.2"
```

**Cambios.**

- `http-methods.ts`: `'query'` al final. De ahí lo leen solos `map-operations.ts`, `map-channels.ts`,
  `document-paths.ts` y la lista de pérdidas de `openapi-format.ts`.
- `interop-to-document.ts`: la versión sale de una función, `versionOf(paths)`: `3.2.0` si algún camino
  escrito tiene `query`, `3.1.0` si no. Se mira lo escrito, no lo pedido: una operación que se quedó
  fuera no cambia la versión.
- `query-round-trip.test.ts`: colección → documento → `@readme/openapi-parser` lo valida → de vuelta,
  mismo método, body y tipo.
- READMEs de `interop-formats` y de Request: «exporta OpenAPI 3.1, o 3.2 si hay requests QUERY».

**No hacer.** Subir a 3.2 los documentos que no lo necesitan. `additionalOperations`.

**Cierre.** `npm run ci:check -- packages/interop-formats`. Es paquete puro: cobertura al 100 %.

### [ ] Fase 4: El recorrido completo, de curl a la CLI, queda probado

**Objetivo.** QUERY sobrevive a todo lo que un request recorre, y hay una prueba que lo dice en cada
paso.

```check
contains packages/codegen/tests/curl/curl-method.test.ts "QUERY"
contains packages/codegen/tests/snippet/curl-command.test.ts "QUERY"
contains packages/codegen/tests/snippet/java-command.test.ts "QUERY"
contains packages/codegen/tests/snippet/powershell-command.test.ts "QUERY"
contains packages/codegen/tests/snippet/snippet-of.test.ts "QUERY"
matches packages/interop-formats/tests/postman /'QUERY'/
matches packages/interop-formats/tests/har /'QUERY'/
matches packages/interop-formats/tests/bruno /'QUERY'/
matches packages/interop-formats/tests/insomnia /'QUERY'/
matches apps/cli/tests /'QUERY'/
contains apps/sync/tests/e2e/request-send.spec.ts "QUERY"
```

**Cambios.**

- `codegen`: no cambia el código, se fija lo que ya hace. `curl -X QUERY --data …` entra como QUERY con
  body; los snippets lo escriben por nombre: `-X QUERY` en curl, `.method("QUERY", …)` en Java,
  `-CustomMethod` en PowerShell. `snippet-of.test.ts` recorre todos los lenguajes y exige el método y
  el body en cada uno.
- Postman, HAR, Bruno e Insomnia: un request QUERY con body JSON entra, y donde hay exportación sale,
  con el mismo método y el mismo texto.
- CLI: `run` lo envía y lo lista.
- `request-send.spec.ts`: elegir QUERY, escribir un JSON, enviarlo al servidor local y leer su eco con
  método y body; el aviso se ve y no estorba el envío.

**No hacer.** Cambiar el formato de los snippets de los demás métodos. Si un paso resulta roto, se
corrige en su paquete en esta misma fase.

**Cierre.** `npm run ci:verify` y `npm run ci:local`.

## Deudas

Ninguna todavía.
