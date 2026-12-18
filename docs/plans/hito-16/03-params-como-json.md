# Plan 03 — Los params se editan también como JSON, y nada se pierde al ir y volver

## Contexto

Los params son una tabla de filas. Para un filtro con objetos y listas hay que escribir a mano cada
`filter[date][from]`, fila por fila. Nadie piensa así: se piensa en un objeto.

El plan agrega **otra forma de ver y editar las mismas filas**: un editor JSONC. No hay formato nuevo.
El archivo, la URL, el envío, los ejemplos, el historial y las exportaciones siguen leyendo filas, y no
se enteran de que existe.

Lo que hoy estorba:

- **Escribir en la URL borra filas.** `splitUrlOf`
  (`apps/sync/src/renderer/features/requests/lib/url-query.ts`) rehace la lista desde el texto: se van
  las filas desactivadas, las descripciones, el tipo y el contrato que trajo un OpenAPI.
- **La edición masiva no es fiable.** `linesOfBulk` (`key-value-line.ts` en `packages/env`) busca por
  nombre y con claves repetidas pierde descripciones. Su borrador vive en el componente y llega a las
  filas solo al volver a la tabla: si se envía antes, sale lo viejo; si se cambia de sección, se pierde.
- **Dos textos se confunden con una plantilla.** `maskedTemplates` (`packages/validate`) cree que
  `"a": "{{x", "b": "y}}"` es una sola `{{…}}` que cruza dos valores.

- **Socket.IO pierde params antes de salir.** Su cliente arma la query con un objeto: `a=1&a=2` llega como
  `a=2`, y un `+` cambia de sentido. En v2, además, con params en la URL la auth no viaja; y por WebSocket
  usa el `WebSocket` global, que ignora cabeceras, proxy y certificados. Comprobado contra un servidor local,
  en v2 y v4. Una lista escrita en JSON se perdería en silencio.

Esta vista solo vale si es **100 % confiable**. Por eso las reglas se probaron antes de escribir el plan,
con un prototipo: 300 000 listas de filas al azar en los tres estilos y 200 000 ediciones al azar de
texto y URL, sin un fallo. El prototipo ya descartó reglas que parecían buenas; las de abajo son las que
quedaron, y se siguen al pie de la letra.

## Lo que no puede fallar

Cada garantía tiene su prueba. Si una regla nueva rompe una garantía, la regla está mal.

| #   | Garantía                                                                                                  | Prueba                                                            | Fase |
| --- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---- |
| G1  | Ver no cambia nada: filas → texto → filas da las mismas filas, en el mismo orden, en los tres estilos     | propiedad, filas al azar                                          | 1    |
| G2  | Leer un texto cualquiera y escribirlo otra vez da las mismas filas                                        | propiedad, textos mutados                                         | 1    |
| G3  | Ningún texto lanza un error: se leen todas sus filas o se dice que no se puede leer                       | propiedad, textos rotos                                           | 1    |
| G4  | El editor marca un error justo cuando el lector no puede leer, y solo entonces                            | propiedad, contra las marcas del editor                           | 3    |
| G5  | «Formatear» no cambia ninguna fila                                                                        | propiedad                                                         | 3    |
| G6  | Tocar una fila no toca las demás; borrar y deshacer devuelve tipo, contrato y descripción                 | propiedad, ediciones al azar                                      | 2    |
| G7  | Editar la URL no borra filas desactivadas ni descripciones, y la URL queda como se escribió               | propiedad y e2e                                                   | 2, 4 |
| G8  | A medio escribir, URL y envío usan lo último legible, y el texto sigue ahí al cambiar de sección y volver | test de componente y e2e                                          | 3, 4 |
| G9  | El servidor recibe las filas encendidas, en orden y con el valor entero                                   | propiedad en `runner`; e2e contra servidor local, en las dos apps | 4–6  |
| G10 | El archivo guardado es idéntico, byte a byte, escrito por JSON o por tabla                                | e2e                                                               | 6    |
| G11 | Abrir y cerrar la vista no acumula memoria                                                                | e2e de memoria                                                    | 6    |

## Decisiones base

- **Las filas mandan.** El texto se arma desde ellas. Cada edición que se puede leer las reescribe al
  instante.
- **Es una vista, no un modo del archivo.** Un botón de icono lleva de la tabla al JSON y otro de vuelta.
  La elección es de cada tabla y dura lo que su pestaña. Un ajuste dice con cuál se abren las nuevas.
- **La llevan Params y el body urlencoded de Request, y los params de Realtime.** Son pares que admiten
  listas y objetos.
- **No la llevan** cabeceras (no anidan, y su texto masivo se pega de otros clientes), path (sus filas las
  pone la URL), form-data (lleva archivos) ni variables de entorno (tienen secretos).
- **La edición masiva se queda** y pasa a escribir al momento.
- **Nada bloquea.** Un JSON a medias no impide guardar ni enviar. Una línea al pie dice qué se usa.

### Ajustes de la revisión · fases 1, 3, 4 y 5

Tres observaciones de la auditoría, ya resueltas. Mandan sobre lo que diga el resto del plan.

- **Comentarios: quien escribe usa siempre `/* … */` para una descripción.** `//` queda solo
  para una fila apagada. Así `// 2026` dentro de una lista ya no puede ser dos cosas en lo que
  Mandor escribe, y `Ctrl+/` sigue apagando y encendiendo. Quien lee no cambia: un texto pegado
  con descripciones en `//` se sigue leyendo por E8 y E9. E10 queda reescrita abajo. La fase 1
  lo fija con G1–G3 (pegar, formatear, deshacer, volver a tabla: mismo orden, repetidos,
  descripciones y estado).
- **Estilos: cada opción enseña su resultado.** Los tres se mantienen y la paleta sigue saliendo
  solo cuando hay anidación (`nested`). Cada fila de la paleta lleva, en texto secundario, el
  mismo ejemplo en su estilo: `a[b]=1`, `a.b=1`, `a={"b":1}`. Sin vista previa aparte ni segundo
  estado. Entra en la fase 3, en `KeyValueJsonActions`. Cambiar de estilo no cambia las filas: si el
  texto se lee, se rearma desde las filas en el estilo nuevo; si está a medias, se guarda el
  estilo y el texto se queda. La paleta sale si alguna fila está dentro de un objeto (`nestedPairs`),
  aunque esa fila esté apagada.
- **Borrador incompleto: la marca va en la etiqueta de Params.** El pie desaparece al cambiar de
  sección. Mientras el borrador no se lee, la etiqueta de la sección (la pestaña Params o Body
  en Request, la sección de params del diálogo en Realtime) lleva un punto con nombre accesible
  `paramsDraftUnread` («JSON sin terminar: se usan los últimos params válidos» / «Unfinished
  JSON: the last valid params are used»). No hay indicador junto a Enviar ni junto a Conectar, ni
  modal, ni bloqueo. Al cerrar la llave, el punto se va. Entra en las fases 4 y 5, con el mismo
  estado que ya alimenta el pie; cada una añade su caso de jsdom (salir de Params con el JSON a
  medias deja el punto; completarlo lo quita). En Realtime, lo que el socket abierto ya marcó lo
  dice la barra de la conexión ([plan 04](04-conexion-de-realtime.md), fase 6), no esta vista.

### Cómo se escribe

Ejemplo completo. A la izquierda, filas; a la derecha, el texto que sale.

| Fila                                     | Activa | Descripción   |
| ---------------------------------------- | ------ | ------------- |
| `page` = `1`                             | sí     | Página actual |
| `limit` = `{{limit}}`                    | sí     |               |
| `status` = `active`                      | sí     |               |
| `status` = `closed`                      | no     | Los cerrados  |
| `tag` = `a`, `tag` = `b`                 | sí     |               |
| `user[roles][]` = `admin`, `dev`         | sí     |               |
| `grid[0][]` = `1`, `grid[0][]` = `2`     | sí     |               |
| `filter[date][from]` = `2026-01-01`      | sí     |               |
| `filter[date][to]` vacío                 | no     |               |
| `item[0][id]` = `1`, `item[1][id]` = `2` | sí     |               |
| `zip` = `0123`                           | sí     |               |
| `sort` = `-date`                         | no     |               |

<!-- prettier-ignore -->
```jsonc
{
    // Página actual
    "page": 1,
    "limit": "{{limit}}",
    "status": "active",
    // Los cerrados
    // "status": "closed",
    "tag": ["a", "b"],
    "user": {
        "roles": ["admin", "dev"]
    },
    "grid": [
        [1, 2]
    ],
    "filter": {
        "date": {
            "from": "2026-01-01",
            // "to": ""
        }
    },
    "item": [
        {
            "id": 1
        },
        {
            "id": 2
        }
    ],
    "zip": "0123",
    // "sort": "-date"
}
```

**Valores**

- **E1.** Un valor que es `true`, `false` o un número JSON exacto
  (`-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?`) sale sin comillas. Con tipo `string` en la fila, con comillas.
  Todo lo demás, con comillas: `0123`, `null`, una plantilla. U+2028 y U+2029 salen escapados: Monaco los
  toma por saltos de línea.
- **E2.** Al leer, un número o un booleano se copia **tal como está escrito**, nunca pasa por `Number`:
  `1.0` sigue siendo `1.0` y un id de 20 dígitos no se redondea. `null` es una clave sin valor, igual que
  `""`. Una plantilla sin comillas, `{{limit}}`, vale por su texto.

**Listas y objetos**

- **E3.** Solo se agrupan filas **seguidas**. Si la misma clave vuelve más abajo, se escribe otra vez: el
  orden de la URL no cambia nunca. Por eso se camina el árbol del texto en orden y **jamás se arma un
  objeto de JavaScript**: una clave repetida o `__proto__` se perdería.
- **E4.** Una lista se escribe según dónde esté, para que cada servidor lea todos sus valores:
    - **En la raíz**, en los tres estilos, filas seguidas con la misma clave son una lista si hay al
      menos dos encendidas (`tag=a&tag=b`). Con una sola encendida, cada una va en su línea: es el caso
      de un param con alternativas apagadas. Para PHP y Rails la clave lleva sus corchetes, y se queda
      como es: `{"tag[]": ["a","b"]}` son las filas `tag[]=a`, `tag[]=b`.
    - **Dentro de un corchete**, solo en el estilo Corchetes, una lista es la clave con `[]` al final:
      `{"user": {"roles": ["a","b"]}}` son `user[roles][]=a`, `user[roles][]=b`. Una sola fila con
      `[]` ya es una lista (`"roles": ["a"]`), aunque esté apagada: el `[]` es lo que la marca. Las filas
      seguidas sin `[]` (`user[roles]=a`, `user[roles]=b`) se quedan como la clave repetida que son,
      sin plegarse en lista; la clave repetida es lo que cada servidor lee a su manera.
    - Puntos y JSON no cambian: la clave se repite y filas seguidas son una lista.
- **E5.** Un objeto dentro de una clave se escribe en las filas según el estilo:

    | Estilo               | `{"a": {"b": 1}}` es | Al mostrar, una fila se anida si                                                                          |
    | -------------------- | -------------------- | --------------------------------------------------------------------------------------------------------- |
    | Corchetes, el normal | `a[b]` = `1`         | su clave casa con `^[^\[\]]+(\[[^\[\]]+\])+(\[\])?$`                                                      |
    | Puntos               | `a.b` = `1`          | su clave casa con `^[^.]+(\.[^.]+)+$`                                                                     |
    | JSON                 | `a` = `{"b":1}`      | su valor es un objeto, o una lista con algo anidado, y escrito compacto da **exactamente** el mismo texto |

    Una clave que no casa, o que lleva `{{`, se muestra entera, sin partir. `a[]` es una clave como otra
    (la lista de la raíz que PHP lee, E4); `[]` al final de `a[b][]` no es un nombre sino la marca de
    lista, y un miembro que se llame `b[]` dentro de un objeto es la clave entera `a[b[]]`. Vacíos, `{}` y `[]` no mandan
    nada.

- **E6.** En una lista, lo simple sigue E4 (`a=1&a=2` en la raíz, `u[r][]=1` dentro de un corchete) y lo
  anidado lleva su posición (`a[0][b]=1`). Una lista dentro de una lista lleva la posición por fuera y el
  `[]` en la hoja: `{"tag": [[1,2]]}` son `tag[0][]=1`, `tag[0][]=2`; `{"e": [[1],[2]]}` son `e[0][]`,
  `e[1][]`; `{"a": [[[1]]]}` es `a[0][0][]=1`. La posición cuenta también lo comentado, para que volver a
  encenderlo no mueva al resto, y un elemento simple comentado en un corchete es la fila `P[]` apagada.
  Al mostrar, posiciones seguidas desde 0, cada una con filas que siguen (un objeto) o filas que
  acaban en `[]` (una lista), vuelven a ser una lista. Lo escrito a mano de otra forma se lee igual y
  se muestra como está, sin plegarse: `tag[0]=1&tag[0]=2` y `tag[0][0]=1&tag[0][1]=2` no son `[[1,2]]`.
  En estilo JSON, una lista de valores simples se repite igual; una lista con algo anidado es un solo valor.

    | Servidor                                   | `tag=a&tag=b`  | `tag[]=a&tag[]=b` | `tag[0][]=1&tag[0][]=2` |
    | ------------------------------------------ | -------------- | ----------------- | ----------------------- |
    | Spring, .NET, FastAPI, Django, Go, OpenAPI | lista          | texto `tag[]`     | no aplica               |
    | PHP, Rails                                 | solo el último | lista             | lista dentro de lista   |
    | `qs` (Node)                                | lista          | lista             | lista dentro de lista   |

**Comentarios**

- **E7.** Una fila desactivada es su línea comentada con `//`. Lleva coma toda fila que tenga otra
  después, encendida o no. Así `Ctrl+/` enciende y apaga sin tocar comas, y en este editor una coma
  sobrante **no es un error**.
- **E8.** Un bloque seguido de líneas `//` se lee así: una línea que **empieza como fila** (`"` o `//`
  dentro de un objeto; cualquier valor JSON dentro de una lista) se intenta leer, sumando las de abajo
  mientras quede incompleta. Si se lee, son filas desactivadas. Si no, es texto. Vale para un objeto entero
  comentado de una vez, con comentarios dentro. Fuera de todo objeto, en el documento, una línea que
  empieza con `{` se lee igual: `Ctrl+A` y `Ctrl+/` dejan todas las filas apagadas. Si ese bloque no se
  lee como un objeto, el texto no se lee (nunca queda vacío ni se pierden las filas).
- **E9.** Al leer, todo lo demás es descripción (un `//` así solo llega pegado: Mandor no lo escribe, ver
  E10): la de la fila que viene; en la misma línea tras el valor, la de esa
  fila; sin ninguna después, se suma a la última. Varias líneas se unen con un salto.
- **E10.** `/* … */` es **siempre** descripción, y el que escribe usa **siempre** esta forma para una
  descripción, empiece como empiece: `//` lo escribe solo para una fila apagada (E7). Dentro, `*/` se escribe `*\/`,
  y cada `\` que ya estuviera entre `*` y `/` se conserva detrás. Al leer se quita un espacio de cada
  extremo y se deshace el escape.
- **E11.** Los saltos `\r\n`, `\r`, U+2028 y U+2029 de una descripción se escriben `\n`: Monaco los cambia
  igual, y así las dos partes comparan lo mismo.

**Documento**

- **E12.** Vacío es «sin params». Si no es un objeto, o algo no se puede leer, se rechaza entero: nunca se
  lee la mitad.
- **E13.** Una fila sin clave, sin valor y sin descripción es la que la tabla tiene a medio escribir: no se
  muestra.

### Límites, dichos de frente

| Caso                                          | Qué pasa                                                                                                                               |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Comentario en un documento sin ninguna fila   | Vive en el texto mientras la pestaña está abierta                                                                                      |
| `{}` y `[]` vacíos                            | Igual: no hay fila que los guarde                                                                                                      |
| Comentario dentro de un objeto en estilo JSON | Una nota (`/* */` o `//` que no parece fila) pasa a la descripción; una línea `//` que parece fila no se lee y el texto queda sin leer |
| Editar la tabla o la URL con un texto propio  | El texto se rearma con el formato de Mandor, en un paso de deshacer                                                                    |
| Cerrar la app con el JSON a medias            | Vuelven las filas de la última versión legible                                                                                         |
| Guardar un request suelto en una colección    | Cambia su dirección: el texto se rearma desde las filas                                                                                |
| Deshacer                                      | No cruza de una vista a otra                                                                                                           |
| Lista en la raíz para PHP o Rails             | La clave lleva sus corchetes: `"tag[]": ["a","b"]`                                                                                     |
| `user[roles]=a`, `user[roles]=b` escritos     | Se leen igual y se muestran como la clave repetida, sin plegarse                                                                       |

## No entra aquí

- Params con la forma que pide el contrato (`style` y `explode` de OpenAPI): hoy el contrato no los guarda.
- Listas separadas por coma (`a=1,2`): se escriben como texto, `"a": "1,2"`.
- Sugerir claves desde el contrato.
- Mandar params en el body: es el método QUERY, [plan 02](02-metodo-query.md).
- Cómo se codifica al enviar lo que se escribe en la URL. Cambia lo que sale por la red y va aparte.

## Librerías antes que código

| Pieza                   | Candidata                                              | Decisión                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leer JSONC              | `createScanner` de `jsonc-parser` 3.3.1 (ya instalado) | Entra. Da posiciones y comentarios. `parse` no sirve: arma un objeto y pierde claves repetidas, números largos y comentarios                                                              |
| Escribir JSONC          | `modify` de `jsonc-parser`                             | No: edita por ruta y no admite claves repetidas. Se escribe a mano, sobre E1–E11                                                                                                          |
| Objetos en la URL       | `qs`                                                   | No: su salida no vuelve igual (ordena, limita a 20 índices, junta claves separadas)                                                                                                       |
| Editor                  | `CodeEditor` de `@mandor/ui`, lenguaje `jsonc`         | Entra el que ya existe                                                                                                                                                                    |
| Pruebas por propiedades | `fast-check` 4.11.0, MIT, publicada el 2026-11-21      | Entra en `devDependencies` de la raíz. Busca el caso que rompe la regla y lo reduce al mínimo; trae pruebas de secuencias (`fc.commands`). Un generador propio no reduce y se revisa peor |

## Las dos apps

| Pieza                                           | Dónde vive                 | Quién la usa                                       |
| ----------------------------------------------- | -------------------------- | -------------------------------------------------- |
| Leer y escribir el texto                        | `packages/validate`        | las dos                                            |
| Emparejar lo escrito con las filas que ya había | `packages/schema`          | las dos: JSON, edición masiva y URL                |
| Vista, botones, pie y borradores                | `packages/env`             | las dos y el ui-lab                                |
| Ajuste `editor.paramsView`                      | `packages/schema`          | las dos                                            |
| Barra de la URL y body urlencoded               | `apps/sync`                | Request: Realtime no tiene barra que escriba filas |
| Params del saludo de Socket.IO                  | `packages/transport-async` | Realtime: Request no abre sockets                  |

`validate` ya es el dueño del texto JSON de la app (`wireJson`, `compactJson`, `maskedTemplates`) y no
importa a nadie: recibe y devuelve pares propios, no `RequestLine`.

## Criterios de entrada

- Ningún paquete nuevo.
- `@mandor/env` gana la dependencia `@mandor/validate`.
- `fast-check` entra con cinco consumidores en este PR: `validate`, `schema`, `ui`, `runner` y `apps/sync`.
- El [plan 01](01-barra-del-editor.md) está hecho: la vista usa `EditorRail`, `EditorRailPalette` y el
  icono `json`.

### [x] Fase 1: Filas y JSON se convierten una en otra sin perder nada

**Objetivo.** Dos funciones puras cumplen E1–E13 y G1–G3, con las pruebas que lo demuestran, antes de que
exista un solo píxel.

```check
contains package.json "fast-check"
exports @mandor/validate pairsOfJson
exports @mandor/validate jsonOfPairs
exports @mandor/validate nestingOfPairs
tested packages/validate/src/pairs-json/pairs-of-json.ts
tested packages/validate/src/pairs-json/pair-comments.ts
tested packages/validate/src/pairs-json/pair-path.ts
tested packages/validate/src/pairs-json/json-of-pairs.ts
file packages/validate/tests/pairs-json/round-trip.property.test.ts
file packages/validate/tests/support/fuzz.ts
absent packages/validate/src/template-mask/template-mask.ts "[^}]*"
absent packages/ui/src/editor/monaco/jsonc-monarch.ts "[^}]*"
contains packages/validate/README.md "pairsOfJson"
```

**Cambios.**

- Contrato, en `packages/validate/src/pairs-json/`:

    ```ts
    type JsonPair = { description: string; enabled: boolean; key: string; value: string };
    type PairNesting = 'brackets' | 'dots' | 'json';

    pairsOfJson(text: string, nesting: PairNesting): { nested: boolean; pairs: JsonPair[] } | null;
    jsonOfPairs(
        pairs: readonly (JsonPair & { quoted?: boolean | undefined })[],
        layout: { indent: string; nesting: PairNesting },
    ): string;
    nestingOfPairs(pairs: readonly JsonPair[]): PairNesting;
    ```

    `null` es «no se puede leer». `nested` dice si hay un objeto dentro de una clave. `quoted` es la fila de
    tipo `string`. `nestingOfPairs`: `brackets` si alguna clave anida con corchetes; si no, `json` si algún
    valor se mostraría como objeto; si no, `brackets`. Nunca adivina `dots`: `user.name` suele ser una clave
    entera.

- `pairs-of-json.ts` lee por descenso sobre los tokens de `createScanner`. `pair-comments.ts` lleva E8–E10
  para los dos sentidos: el que escribe pregunta al mismo «¿empieza como fila?» que usa el que lee.
  `pair-path.ts` parte y une claves (E5). Una regla, un sitio.
- `template-mask.ts`: la plantilla pasa a `/\{\{[^}"\\\n]*\}\}/g`. Ya no cruza comillas ni líneas. Lo mismo
  en el color del editor, `jsonc-monarch.ts`.
- `tests/support/fuzz.ts`: `RUNS = 5_000` y una semilla fija, para que un test no se ponga rojo sin cambio
  de código. Al fallar, `fast-check` escribe el caso mínimo: se agrega como caso con nombre.
- **Material de las propiedades.** Filas de 0 a 6, con claves y valores de una lista de casos malos
  mezclados con texto al azar: claves repetidas, seguidas y separadas; `a[b]`, `a[]`, `a[b][]`,
  `a[0][b]` con huecos, `a.b`, `{{a.b}}`, corchetes rotos, `__proto__`, vacía; valores `1.0`, `01`, `1e5`,
  `true`, `null`, JSON compacto y JSON con espacios, `{{t}}`, `{{` sin cerrar, `"`, `\`, `\n`, `\r`,
  U+2028, un sustituto suelto, emoji, `&`, `#`, `=`; descripciones que parecen una fila, de varias líneas,
  con `*/`, `*\/`, `/*` y `//`.
- **Propiedades**: G1 en los tres estilos. G2 y G3 sobre el texto escrito, con una a tres mutaciones
  (insertar o borrar trozos) y truncado en cada posición.
- **Casos con nombre**: el ejemplo de este plan, entero; cada regla E1–E13, uno o más; cada fila de la tabla
  de límites; un objeto entero comentado con un comentario dentro; `"a": 1, // "b": 2` en una línea; un
  id de 20 dígitos; una clave `{{a.b}}` en estilo puntos, que no se parte.

**No hacer.** Tocar la interfaz. Normalizar, ordenar o «arreglar» una fila.

**Cierre.** `npm run ci:test -- packages/validate/tests/pairs-json` y
`npm run ci:check -- packages/validate packages/ui`. Cobertura al 100 %. Dos comprobaciones a mano, que se
cuentan en el cuerpo del commit:

1. Con `RUNS` en 200 000 y semilla al azar, tres corridas sin fallos. Después, `RUNS` vuelve a 5 000.
2. Romper cada regla, de una en una, y ver un test en rojo: descripción que parece fila sin `/* */`; `*/`
   sin escapar; agrupar filas no seguidas; número con cero delante sin comillas; posiciones con huecos como
   lista; JSON con espacios mostrado como objeto; plantilla partida por el punto; plantilla que cruza
   comillas; posición que no cuenta lo comentado.

### [x] Fase 2: Escribir en la URL o en el texto masivo ya no borra lo que ahí no se ve

**Objetivo.** Quien edita la URL conserva filas desactivadas, descripciones, tipo y contrato. Es útil sin la
vista JSON, y ella se apoya en esto.

```check
exports @mandor/schema matchedRequestLines
tested packages/schema/src/request/matched-request-lines.ts
file packages/schema/tests/request/matched-request-lines.property.test.ts
contains apps/sync/src/renderer/features/requests/components/panel/RequestPanel.tsx "splitBarUrl(resource, line, current.query)"
contains apps/sync/src/renderer/features/requests/lib/split-bar-url.ts "splitUrlOf(text, query, requests.gone[resource]"
file apps/sync/tests/unit-node/features/requests/url-query.property.test.ts
contains packages/env/src/components/key-value/key-value-line.ts "matchedRequestLines"
contains packages/env/tests/key-value-table-views.test.tsx "escribe al momento"
```

**Cambios.**

- `packages/schema/src/request/matched-request-lines.ts`:

    ```ts
    type SpelledLine = { description?: string; enabled?: boolean; key: string; value: string };

    matchedRequestLines<T extends RequestLine>(
        spelled: readonly SpelledLine[],
        known: readonly T[],
        gone?: readonly T[],
    ): { gone: T[]; lines: (RequestLine | T)[] };
    ```

    Da a cada par escrito la fila que ya era, en este orden, y cada fila se usa una vez:

    1. Desde el principio y desde el final, las que no cambiaron. Lo editado queda en medio.
    2. En medio, misma clave y mismo valor.
    3. Misma clave.
    4. Una de las que se fueron (`gone`) con esa clave: deshacer un borrado la trae entera.
    5. Si quedan tantas escritas como filas libres, en orden: es un cambio de nombre.
    6. Lo que sobra es fila nueva.

    Se conserva todo lo que la fila llevaba (`schema`, `required`, `meta` y lo que venga después), y lo
    escrito manda en clave y valor. `description` o `enabled` ausentes: se quedan como estaban. `''` en
    `description` la quita. `gone` sale con las filas libres primero y, detrás, las que ya estaban y nadie
    usó.

- `url-query.ts`: `splitUrlOf(line, previous)`. Compara la query con las filas encendidas, tal como se
  escribieron en la barra, desde el principio y desde el final: las que siguen igual se conservan enteras
  aunque su valor lleve `&`. Solo el tramo de en medio se parte por `&`. Las desactivadas vuelven detrás de
  la fila que tenían delante, o al principio. Sin `?` quedan solo las desactivadas. `splitUrlOf(line,
previous, gone)` devuelve también `gone`, las filas que la barra dejó fuera, y las vuelve a ofrecer a la
  llamada siguiente: borrar `a=1` y escribirlo otra vez devuelve la misma fila, con descripción, tipo y
  contrato. `gone` vive en el store de requests con el request (`setGone`, lo suelta `forget`), y
  `splitBarUrl` lo lleva de la barra al store.
- `linesOfBulk` usa `matchedRequestLines`. Un `id` nuevo se saca de **todas** las filas de la tabla: el
  prototipo repitió uno por mirar solo las visibles.
- `unchangedEdges(texto, grafías, separador)` vive en `packages/schema` y lo usan la barra (`&`) y el texto
  masivo (`\n`). El texto masivo no relee las filas del principio y del final que dicen lo que decían: un
  `clave:valor` no puede decirlo todo (un valor con salto de línea, una clave con `:`, un espacio al final,
  una clave que empieza por `//`), y escribir en otra fila no las reescribe. Solo se lee lo de en medio.
- `useKeyValueBulk.ts` (lo usa `useKeyValueTableState.ts`): cada cambio del texto masivo llama a
  `onLinesChange` y guarda `gone` mientras está abierto. Volver a la tabla ya no escribe nada. Las filas
  mandan: si otra vista las cambia con el texto abierto (la URL, el archivo, deshacer), el texto se vuelve a
  decir desde ellas y `gone` se vacía, en el mismo dibujo. Si las filas solo vuelven como las escribió el
  texto, este conserva lo tecleado.
- **Propiedades** (G6, G7), sobre listas al azar con claves repetidas:
    - Sin cambios, salen las mismas filas, por referencia.
    - Borrar una deja idénticas las demás; volver a escribirla la trae entera.
    - Cambiar clave, valor o encendido de una con clave única conserva el resto de esa fila.
    - URL sin cambios: mismas filas. URL con una edición al azar: componerla otra vez da lo escrito (`a=` y
      `a` son lo mismo), y las desactivadas siguen todas, iguales y en orden.
- **Casos con nombre**: escribir `page` letra a letra; intercambiar dos `a`; borrar toda la query; pegar otra
  URL encima; valor `x&y` intacto al editar otro param.

**No hacer.** Cambiar `composeUrlOf`, el pegado de curl ni la codificación al enviar.

**Cierre.** `npm run ci:test` sobre los tests tocados y `npm run ci:check -- packages/schema packages/env apps/sync`.
Con Request abierto: una fila desactivada con descripción sobrevive a escribir en la URL delante, detrás y
encima de ella.

### [x] Fase 3: La vista JSON existe y se prueba en el ui-lab

**Objetivo.** La vista completa, con sus botones, su pie y su borrador, funciona sobre una lista de filas
cualquiera.

```check
contains packages/env/package.json "@mandor/validate"
exports @mandor/env KeyValueJson
exports @mandor/env KeyValueJsonText
exports @mandor/env KeyValueJsonActions
exports @mandor/env usePairsView
tested packages/env/src/components/key-value-json/KeyValueJson.tsx
tested packages/env/src/components/key-value-json/KeyValueJsonText.tsx
tested packages/env/src/components/key-value-json/KeyValueJsonActions.tsx
tested packages/env/src/components/key-value-json/useKeyValueJson.ts
tested packages/env/src/hooks/usePairsView.ts
tested packages/env/src/key-value-drafts-store.ts
contains packages/env/src/components/key-value/KeyValueTools.tsx "onOpenJson"
contains packages/ui/src/editor/editor-options.ts "trailingCommas"
file packages/ui/tests/editor/pairs-json-agreement.property.test.ts
matches packages/icons/icon-sources.json /"table"/
matches packages/icons/icon-sources.json /"brackets"/
contains packages/i18n/src/lang/es/environment.json "keyValueJsonUnread"
contains packages/i18n/src/lang/en/environment.json "keyValueJsonUnread"
file tools/ui-lab/src/blocks/key-value/json.tsx
contains packages/env/README.md "KeyValueJson"
```

**Cambios.**

- **Árbol.** Quien la monta decide dónde van los botones:

    ```tsx
    <KeyValueJson {...lista}>
        <EditorRailFrame>
            <KeyValueJsonText />
            <EditorRail label={…}>
                <KeyValueJsonActions />
            </EditorRail>
        </EditorRailFrame>
    </KeyValueJson>
    ```

    `KeyValueJson` recibe `environment`, `lines: readonly RequestLine[]`, `onClose`, `onLinesChange`,
    `onVariablesChange`, `resource`, `table` y `title`. Trabaja sobre `RequestLine`, sin pasar por
    `KeyValueLine`: sin ids no hay ids que confundir.

- **`useKeyValueJson`** no lleva ningún efecto. Todo se deriva:
    - El borrador, por `resource` y `table`, es `{ gone, pairs, text }`: lo escrito y las filas de la última
      vez que se pudo leer.
    - El texto es el del borrador si sus `pairs` son las filas que llegan; si no, `jsonOfPairs` de las filas.
      Se compara clave, valor, encendido y descripción, sin filas vacías y con los saltos de E11.
    - Al escribir: si se lee, guarda el borrador y llama a `onLinesChange` con `matchedRequestLines`. Si no,
      guarda solo el texto.
    - Las dos apps escriben sus filas en el store en la misma llamada (`editRequest`,
      `scheduleConnectionWrite`). Un dueño que las devolviera tarde haría saltar el texto: un test lo fija.
- **Estilo**: `useResourceSection(resource, …, `${table}-nesting`)`. Sin nada guardado, `nestingOfPairs`, y
  se fija en la primera edición para que no cambie a media frase. Cambiarlo vuelve a leer el mismo texto y
  reescribe las filas; el texto no se mueve.
- **`usePairsView(resource, table, fallback)`**: `rows` o `json`, con `useResourceSection` y `${table}-view`.
- **`key-value-drafts-store.ts`**, dentro de `scopeToOrigin`. Al guardar uno suelta los de recursos que ya no
  están abiertos en `shellStore`, menos el que escribe.
- **`KeyValueJsonText`**: `CodeEditor` con `language="jsonc"`, variables como en el body, ajuste de líneas, y
  `modelKey` de `resource` y `table`. Debajo, solo si no se puede leer, una línea con `role="status"`. `check`
  marca un documento que no es un objeto.
- **`KeyValueJsonActions`**: «Ver como tabla» (`table`), Formatear y, solo si `nested`, la paleta de estilo.
  Cada opción de la paleta lleva su ejemplo en texto secundario: `a[b]=1`, `a.b=1`, `a={"b":1}`.
- **`trailingCommas?: 'ignored' | 'marked'`** en `EditorOptions`, `marked` por defecto. La leen
  `jsoncDiagnostics` y quien la llama.
- **Entrada desde la tabla**: `KeyValueTable` recibe `onOpenJson?: () => void`. Con ella, `KeyValueTools`
  dibuja un `IconButton` `json` antes de «Edición masiva», nunca con el texto masivo abierto. El diseño de la
  tabla no cambia.
- `@mandor/ui` exporta `codeIndent()`, nueva en `code-preferences.ts`: el sangrado que la persona eligió
  (espacios o un tabulador), para `jsonOfPairs`.
- **Iconos**, por `npm run icons`: `table` de Codicons `table`; `brackets` de `symbol-array`; `dots` de
  `ellipsis`.
- **Textos**, en `environment.json`:

    | Clave                     | es                                                          | en                                                                     |
    | ------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------- |
    | `keyValueJson`            | Ver como JSON                                               | View as JSON                                                           |
    | `keyValueRows`            | Ver como tabla                                              | View as table                                                          |
    | `keyValueJsonLabel`       | {{title}} como JSON                                         | {{title}} as JSON                                                      |
    | `keyValueJsonUnread`      | El JSON está incompleto. Se usa lo último que se pudo leer. | The JSON is incomplete. The last version that could be read is in use. |
    | `keyValueJsonObject`      | Se escribe como un objeto: { "clave": "valor" }             | Write it as an object: { "key": "value" }                              |
    | `keyValueNesting`         | Objetos anidados                                            | Nested objects                                                         |
    | `keyValueNestingBrackets` | Corchetes: a[b]=1                                           | Brackets: a[b]=1                                                       |
    | `keyValueNestingDots`     | Puntos: a.b=1                                               | Dots: a.b=1                                                            |
    | `keyValueNestingJson`     | JSON: a={"b":1}                                             | JSON: a={"b":1}                                                        |

- **Tests.**
    - G4, en `packages/ui`: para textos mutados, `jsoncDiagnostics` sin comas marcadas da cero errores si y
      solo si `pairsOfJson` lee, en los tres estilos. Un documento que no es objeto queda fuera: lo marca
      `check`.
    - G5, en el mismo archivo: `pairsOfJson(formattedJsonc(t))` es `pairsOfJson(t)`.
    - Componente: escribir un JSON a medias no llama a `onLinesChange`, muestra el pie y, al desmontar y
      montar, el texto sigue igual; completarlo escribe y quita el pie; filas cambiadas desde fuera rearman el
      texto; cortar una línea y pegarla en otro sitio conserva `meta`, `schema` y `required`; `Ctrl+/` sobre la
      última fila la apaga sin marcar error; cambiar de estilo y volver deja las filas de antes; dos tablas del
      mismo request no comparten borrador; cerrar la pestaña lo suelta.
- **ui-lab**: pestaña JSON en el bloque `key-value`, con el ejemplo de este plan, los tres estilos y un texto
  a medias. `onOpenJson` en `api.ts`.

**No hacer.** Montarla en una app. Guardar el texto en disco o en la sesión. Un `useEffect` que sincronice.

**Cierre.** `npm run ci:check -- packages/env packages/ui packages/icons packages/i18n tools/ui-lab`. En el
ui-lab, claro y oscuro: el cursor no salta al escribir, ni al completar un JSON a medias.

### [x] Fase 4: Request edita Params y el body urlencoded como JSON

**Objetivo.** En Request, escribir en el JSON mueve la URL al momento, y escribir en la URL mueve el JSON.

```check
contains packages/schema/src/preference/editor-preferences.ts "editor.paramsView"
contains packages/i18n/src/lang/es/preferences.json "editorParamsViewHelp"
contains packages/i18n/src/lang/en/preferences.json "editorParamsViewHelp"
tested apps/sync/src/renderer/features/requests/components/pairs/RequestParams.tsx
tested apps/sync/src/renderer/features/requests/components/body/UrlencodedBody.tsx
contains apps/sync/src/renderer/features/requests/components/panel/RequestVariablePanels.tsx "RequestParams"
file apps/sync/tests/unit-dom/features/requests/params-json-sequences.test.tsx
file apps/sync/tests/e2e/params-json.spec.ts
contains docs/specs/mandor.md "Params como JSON"
```

**Cambios.**

- `editor-preferences.ts`: `editor.paramsView`, `select`, valores `['rows', 'json']`, por defecto `rows`,
  sección `editor`, ámbito `app`. Textos en `preferences.json`:

    | Clave                    | es                                                                                         | en                                                                                     |
    | ------------------------ | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
    | `editorParamsView`       | Abrir params como                                                                          | Open params as                                                                         |
    | `editorParamsViewHelp`   | Con qué vista empiezan los params y el body urlencoded. Cada tabla se cambia con su botón. | The view params and urlencoded bodies start with. Each table switches with its button. |
    | `editor-paramsView-rows` | Tabla                                                                                      | Table                                                                                  |
    | `editor-paramsView-json` | JSON                                                                                       | JSON                                                                                   |

- `RequestParams.tsx`: con `rows`, `RequestSectionBody` y `RequestPairs`, que recibe `onOpenJson`. Con `json`,
  la vista a toda la tarjeta, pegada a los bordes como el Body. `RequestVariablePanels` la usa en Params; Path
  sigue con `RequestPairs` sin JSON. Los ejemplos la heredan por `RequestSections`.
- `UrlencodedBody.tsx`: las dos vistas del body urlencoded. Con `json`, `KeyValueJson` envuelve el marco y
  `RequestBodyRail` pone tipo, línea y `KeyValueJsonActions`. Nunca dos barras.
- `docs/specs/mandor.md`: apartado «Params como JSON» con E1–E13, los límites y quién la lleva.
- **Secuencias al azar** (`fc.commands`, en jsdom, con el store real): hasta 20 pasos entre escribir un trozo
  en el JSON, borrar un trozo, editar la URL, apagar una fila en la tabla, cambiar de vista, de estilo y de
  sección. Tras cada paso: la barra muestra `composeUrlOf` de las filas del store; si el JSON se lee, sus
  filas son las del store; si no, hay pie y las filas no cambiaron; ninguna fila desactivada se fue sin que
  alguien la borrara.
- **`params-json.spec.ts`**, contra el servidor local, que responde la URL cruda recibida:
    1. Escribir el ejemplo del plan; la barra lo muestra; enviar; el servidor recibe las filas encendidas, en
       orden, con `{{limit}}` resuelta.
    2. Dejar una llave sin cerrar: aparece el pie, se envía lo último legible, ir a Headers y volver
       conserva el texto; cerrarla quita el pie.
    3. Apagar con `Ctrl+/` y editar la URL: la fila apagada sigue.
    4. Body urlencoded con objeto y lista: el servidor recibe los campos.
    5. Los tres estilos, con su URL.

**No hacer.** Tocar `RequestHeaders`, form-data ni path.

**Cierre.** `npm run ci:test` sobre los tests tocados, con el e2e, y `npm run ci:check -- apps/sync packages/schema packages/i18n`.
Con Request abierto y un panel de 300 px: la barra de botones mide 28, el JSON se lee y el pie no envuelve.

### [x] Fase 5: Realtime edita los params de su conexión como JSON

**Objetivo.** Los params con los que se abre una conexión se escriben como JSON en sus ajustes, con la misma
vista y las mismas reglas, y llegan enteros al servidor también por Socket.IO.

```check
contains apps/async/src/renderer/features/connections/components/dialog/SettingsParamsSection.tsx "KeyValueJson"
contains apps/async/src/renderer/features/connections/components/dialog/SettingsParamsSection.tsx "editor.paramsView"
tested packages/transport-async/src/client/query-agent-of.ts
contains packages/transport-async/src/client/socketio-dial.ts "forceNode"
file apps/async/tests/e2e/params-json.spec.ts
contains docs/specs/mandor.md "params de la conexión como JSON"
```

**Cambios.**

- `SettingsParamsSection.tsx`: con `rows`, la tabla con `onOpenJson`. Con `json`, la vista dentro de una caja
  de `h-64`, con el borde y el radio de `graphql-connection-params`. `resource` es `connectionResource` de la
  conexión, que también la encuentra cuando el diálogo se abre desde el lateral, sin pestaña. La URL de
  arriba se mueve al escribir.
- **Socket.IO lleva la query tal como se escribió.** `dialSocketIo` quita la query de la URL antes de dársela
  al cliente. `query-agent-of.ts` envuelve un agente HTTP, como ya hace `polling-agent-of.ts`, y en
  `addRequest` la pone en `request.path`, delante de la del protocolo. Se descartan de lo escrito `EIO`,
  `transport` y `sid`, que son del protocolo y hoy ya los pisa. El agente va en `transportOptions`, en
  `polling` y en `websocket`, sobre el proxy si hay uno. v2 recibe `forceNode: true`: sin él usa el
  `WebSocket` global y no mira el agente, las cabeceras ni los certificados. Si al llegar aquí esto ya está en
  `main`, quedan solo sus pruebas.
- **Tests de Socket.IO**, en `packages/transport-async`, en v2 y v4, con `polling-only`, `websocket-only` y
  `polling-then-upgrade`: la URL **cruda** que recibe el servidor lleva `b=0&a=1&a=2&f%5Bx%5D=1%262&t=mine&flag`
  en ese orden. No se mira `handshake.query`: el servidor oficial también se queda con la última repetida. En
  v2, la auth viaja junto a los params, y una cabecera, un proxy y un certificado propio llegan por WebSocket.
- **Tests de la vista.** Unidad: JSON a medias no escribe la conexión; completarlo, sí. e2e, con un WebSocket y
  un Socket.IO locales: escribir objeto, lista y variable, conectar, y la URL cruda del saludo lleva esos params
  en orden. Cerrar el diálogo con el JSON a medias y volver a abrirlo, con la pestaña abierta,
  conserva el texto.
- `docs/specs/mandor.md`: en el mismo apartado, los params de la conexión como JSON.

**No hacer.** Cabeceras, auth ni el nombre del evento.

**Cierre.** `npm run ci:test` sobre los tests tocados, con el e2e, y
`npm run ci:check -- apps/async packages/transport-async`. El aviso «se aplica al conectar» sigue en su sitio y el diálogo no gana una segunda barra de desplazamiento.

### [x] Fase 6: El recorrido completo queda probado, del teclado al servidor y al disco

**Objetivo.** Las once garantías tienen una prueba en verde dentro de `verify` o de los e2e.

```check
file packages/runner/tests/request/pairs-wire.property.test.ts
file apps/sync/tests/e2e/params-json-road.spec.ts
contains apps/sync/tests/e2e/release-memory.spec.ts "JSON view"
contains docs/specs/mandor.md "fast-check"
```

**Cambios.**

- `pairs-wire.property.test.ts` (G9): para filas al azar, `new URL(url).searchParams` del request resuelto es
  la lista de filas encendidas y con clave, en orden. Lo mismo con el body urlencoded. Los sustitutos sueltos
  quedan fuera: una URL no puede llevarlos.
- `params-json-road.spec.ts` (G10), por JSON y por tabla, en dos requests:
    - Mismo contenido, guardar los dos con `Ctrl+S`: los archivos son iguales byte a byte, salvo nombre e id.
    - Cerrar y abrir la app: la vista elegida vuelve y las filas también.
    - El curl copiado es el mismo. Exportar a OpenAPI y a Postman, también.
    - Guardar la respuesta como ejemplo y abrirlo: sus params son los mismos.
    - Un cambio del archivo hecho fuera, con la vista abierta, llega al texto.
- `release-memory.spec.ts` (G11): abrir y cerrar la vista JSON 50 veces, en dos pestañas, deja montón,
  documentos y oyentes donde estaban.
- `docs/specs/mandor.md`: en el apartado, una línea con qué prueba cada garantía y que las propiedades corren
  con `fast-check` y semilla fija.

**No hacer.** Bajar `RUNS` para ganar segundos. Saltar un caso que falla: se corrige la regla en su fase.

**Cierre.** `RUNS` en 200 000 y semilla al azar una última vez, en todas las propiedades, sin fallos; vuelve a
5 000. `npm run ci:verify` y `npm run ci:local`. Con las dos apps abiertas, media hora de uso real: escribir,
pegar un JSON ajeno, apagar, deshacer, cambiar de vista y de estilo, editar la URL, enviar.

## Deudas

Ninguna todavía.
