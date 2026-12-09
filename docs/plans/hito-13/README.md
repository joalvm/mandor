# H13 — GraphQL en las dos apps

Abierto el 2026-12-09. Request gana el request GraphQL como tipo propio, con su pestaña; Realtime
gana el transporte GraphQL sobre WebSocket, con operaciones y suscripciones. Lo común —leer un
esquema, el árbol de campos, la documentación y el editor— se escribe una vez.

| Plan                         | Entrega                                                                                                       | Prerequisitos | Estado    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------- | --------- |
| [01](01-nucleo-graphql.md)   | El esquema, el árbol de campos, la documentación y el editor GraphQL viven en paquetes y Request ya los monta | ninguno       | pendiente |
| [02](02-request-graphql.md)  | Request crea, edita, guarda y envía requests GraphQL como tipo propio                                         | 01            | pendiente |
| [03](03-realtime-graphql.md) | Realtime abre conexiones GraphQL y envía operaciones y suscripciones por ellas                                | 02            | pendiente |

En orden: 03 usa el selector de esquema y el glifo que trae 02. Un plan = una rama, apilada sobre
la del plan anterior; un commit por fase; el hito sale en un solo PR al final.

## La vara

Vale igual para quien ejecuta y para quien evalúa. Pasar los gates es el piso, no la meta: un
plan está hecho cuando un tercero lee el diff y no encuentra un atajo.

- **Robustez.** Cada camino que puede fallar —disco, red, socket, JSON o GraphQL escrito por el
  usuario, un esquema enorme, un archivo editado a mano— tiene su fallo nombrado, su texto en es y
  en, y su test. Ningún `catch` traga un error ni lo vuelve un valor vacío sin decirlo. Lo que el
  usuario escribió nunca se pierde ni se reescribe fuera de lo que su gesto pidió.
- **Nada barato.** Prohibido: leer GraphQL o JSON con expresiones regulares, `split` o `indexOf`
  (se usa el parser: `graphql`, `jsonc-parser`, `JSON.parse`); armar JSON pegando texto, salvo el
  único injerto que nombra el plan 02, hecho en el offset que da `jsonc-parser`; `as unknown as`;
  `any`; `eslint-disable`, `@ts-ignore` o `@ts-expect-error` nuevos; un test saltado, aflojado o
  borrado para pasar; una espera por reloj; un `if` o `switch` sobre la app, el tipo de item o el
  transporte (se elige por tabla tipada); un número mágico sin nombre.
- **Limpio y claro.** Un archivo, una idea. Nombres llanos que dicen qué es, sin jerga de patrones
  (`adapter`, `strategy`, `manager` nuevo…). Funciones cortas con guardas. La estructura que ya
  existe antes que una capa nueva. Un comentario dice por qué, nunca qué.
- **Bien estructurado.** Cada pieza vive donde dicen las skills `architecture` y `react-components`
  y estos planes; lo que sirve a las dos apps, una vez y registrado por las dos.
- **Medido.** Un esquema grande (GitHub: ~1 MB de SDL, miles de tipos) no se recorre entero por
  render ni por tecla; lo que se construye de él se reutiliza; nada de lo que vive por pestaña
  crece sin techo.

Si el plan y el código chocan, o el plan calla algo que hay que decidir, se para y se pregunta al
usuario con AskUserQuestion. Nada se decide en silencio ni se rellena con lo que parezca razonable.

## Para quien ejecuta

- Skill `plan-execution` en cada fase: baseline, check en rojo, TDD, escalera de gates, un commit
  por fase. Además `testing` y `code-style` siempre; `architecture` en las fases que crean archivos,
  paquetes, IPC o disco; `react-components` y `ui-design` en las que tocan algo visible;
  `iconography` para el glifo; `git-workflow` para ramas y commits.
- Re-anclar antes de tocar: abrir por rangos lo que la fase cita. Las rutas, nombres y contratos
  nuevos que escribe el plan son obligatorios; los números de línea citados pueden haberse movido.
- Los tipos que el plan escribe son el contrato público. Lo interno (archivos auxiliares, nombres
  privados) lo decides tú, con la vara.
- Tests con recursos reales: servidor HTTP o WebSocket de verdad en un puerto libre, disco y repo
  git temporales. Un doble solo donde el proceso no puede tener el recurso (diálogo del sistema), y
  el que ya existe.
- Paquetes puros (`graphql`, `schema`, `store-fs`, `transport-async`, `runner`, `ipc`,
  `interop-*`): cobertura 100 % con tests node.
- Textos en es y en con `npm run i18n`; ninguna palabra de git, ninguna ruta.
- Nada deshabilitado: un control que no puede hacer lo que dice explica por qué o lleva a
  arreglarlo.

## Para quien evalúa

Cada plan terminado se evalúa sobre su rama, contra este README y su propio plan. Se prueba lo que
el plan pide, no lo que el ejecutor dice que hizo, y se busca también lo que falta. Prioridades en
orden; un hallazgo alto se reporta aunque todo lo de abajo esté impecable:

1. **Datos en disco.** Lo viejo se lee igual (un body GraphQL de HTTP, una caché, un historial); la
   primera escritura cambia solo lo que debe; los bytes fuera del cambio quedan idénticos; un
   corte a mitad de escritura no deja nada ilegible; una versión 0.1.x que lee lo nuevo no rompe
   ni borra.
2. **Secretos.** Un valor marcado secreto nunca llega a un archivo del repo ni al remoto:
   `connectionParams` resueltos, URL resuelta, caché por hash, historial redactado, actividad.
3. **Protocolo.** GraphQL over HTTP (`Accept`, `Content-Type`), `graphql-transport-ws` y
   `graphql-ws` al pie de la letra: orden de mensajes, ack, ping y pong, `complete`, códigos de
   cierre, ids únicos, reconexión.
4. **Ediciones del constructor.** Cada clic cambia solo su rango; comentarios, orden y formato del
   usuario intactos; nombres de operación y variables según las reglas del plan 01.
5. **Fronteras.** depcruise, capas, registros, nada elegido por `if` sobre app, tipo o transporte.
6. **Tests.** Recursos reales; aserciones de conducta, no de implementación; cobertura de los
   puros; casos límite del plan presentes de verdad.
7. **Código.** La vara entera: robustez, nada barato, limpio, claro, bien estructurado.
8. **Interfaz.** Coherencia con el resto de Mandor, i18n, nada deshabilitado, sin vocabulario de
   git, teclado.
9. **Memoria y tiempo** con un esquema grande y muchas pestañas.

Cómo: `git diff <base>...<rama>`, `npm run plans`, una vez `npm run ci:verify`, y los e2e de la
rama con `npm run ci:e2e -- graphql`. Entrega una lista ordenada por prioridad: archivo:línea, el
escenario concreto que falla y el arreglo propuesto. No arregla nada sin que el usuario lo pida.

## Al cerrar H13

- `docs/specs/mandor.md`: fila H13 en Hitos cerrados; fila GraphQL en la tabla de diferencias
  (Request: tipo de request; Realtime: transporte y operación); `graphql-schemas/` en el árbol de
  Disco; `graphql-editor` donde la spec lista los paquetes.
- `docs/specs/pendiente.md`: fuera la fila «Suscripciones GraphQL».
- Esta carpeta se borra y la fila de H13 en [README](../README.md) pasa a `hecho`.
