# H16 — Edición, conexiones fiables, contratos y CI/CD

Hito abierto. Diez planes, del 01 al 10. Los planes 04–08 salen de revisar, contra el código, una
auditoría adversarial del producto (corte `7f68d474`) y los diecinueve planes que se escribieron de
ella: quedan cinco. Lo descartado y su motivo, abajo.

Antes de ejecutar un plan, comprobar sus rutas y líneas contra el árbol del día: las líneas
citadas son del corte en que se escribió.

## Orden

| Plan                                 | Entrega                                                                                            | Prerequisitos | Estado    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------- | --------- |
| [01](01-barra-del-editor.md)         | Los controles de cada editor, en una barra de botones a su lado, igual en las dos apps             | ninguno       | pendiente |
| [02](02-metodo-query.md)             | QUERY es un método más de Request, con aviso de que es nuevo, y OpenAPI 3.2 lo lleva               | ninguno       | hecho     |
| [03](03-params-como-json.md)         | Los params se editan también como JSON, sin perder nada al ir y volver, en las dos apps            | 01            | pendiente |
| [04](04-conexion-de-realtime.md)     | La conexión de Realtime dice la verdad: cerrar gana, nada revive solo y la barra nombra el destino | ninguno       | pendiente |
| [05](05-socketio-fiel.md)            | Socket.IO sale y llega como es: JSON como objeto, eventos completos, ACK cierto                    | 04            | pendiente |
| [06](06-veredicto-graphql.md)        | Una respuesta GraphQL da el mismo veredicto pese lo que pese                                       | ninguno       | pendiente |
| [07](07-importacion-sin-perdidas.md) | Importar no pierde nada: ids repetidos se rechazan, lo editado no se poda y un rename no duplica   | ninguno       | hecho     |
| [08](08-export-en-cli.md)            | `mandor export` saca del workspace el contrato o la colección que un pipeline necesita, a medida   | ninguno       | en curso  |
| [09](09-cola-de-fusion.md)           | Main recibe solo lo que la cola de GitHub ya probó, y ningún workflow confía en un tag             | ninguno       | en curso  |
| [10](10-pruebas-rapidas.md)          | El PR responde en menos de diez minutos sin quitar ni un caso de prueba                            | 09 (fase 2)   | pendiente |

## Recorrido

- **01–03. Edición.** Barra del editor, QUERY y params como JSON. 03 usa la barra de 01.
- **04–05. Realtime fiable.** 04 arregla la vida del socket (apertura, reintentos, causas,
  operaciones GraphQL, destino marcado). 05 arregla Socket.IO y usa la causa `too-large` de 04.
- **06–07. Request y archivos fiables.** Independientes entre sí y de lo demás.
- **08. CI/CD.** `mandor export`: el contrato en una ruta fija, con `--check` para el pipeline, y
  la entrega a un tercero con título, versión, servidores y partes a elegir.
- **09–10. CI del repo.** Cola de fusión en la organización `usemandor` y web en `usemandor.com`;
  después, pruebas y gates repartidos hasta un PR de menos de diez minutos. 09 pide pasos del
  usuario (organización, DNS, transferencia) entre sus fases 2 y 3; 10 arranca tras la fase 2
  de 09.

Mandan los prerrequisitos, no la numeración. 04, 06, 07 y 08 pueden ir en paralelo: no comparten
archivos de código, salvo secciones distintas de `apps/cli/src/cli/usage.ts` y del README de la
CLI (06, 07 y 08).

## Qué hallazgo cierra cada plan

| Hallazgo de la auditoría                               | Plan                                                     |
| ------------------------------------------------------ | -------------------------------------------------------- |
| A1 · una apertura vieja le gana a Cerrar               | 04 fase 1                                                |
| A2 · sin reintentos y revive al volver la red          | 04 fase 2                                                |
| A3 · operaciones GraphQL contestadas que no se retiran | 04 fase 4                                                |
| A4 · ACK vacío registrado como agotado                 | 05 fase 3                                                |
| C1 · la barra muestra una dirección y el socket otra   | 04 fases 5 y 6                                           |
| C2 · namespace y query de Socket.IO                    | cerrado en `e6c187a5`; el payload como objeto, 05 fase 1 |
| C3 · eventos sin argumentos o con varios               | 05 fase 2                                                |
| C4 · `errors` ignorados en un cuerpo de más de 1 MiB   | 06                                                       |
| C5 · «resultado desconocido» tras recibir el dato      | 04 fase 4                                                |
| C6 · latido y límite que no aplican; cierre sin causa  | 05 fase 4 y 04 fase 3                                    |
| C7 · el archivo de workspace dice una cosa y hace otra | 07 fase 2                                                |
| C8 · ids repetidos se pisan                            | 07 fase 1                                                |
| CLI para CI/CD                                         | 08                                                       |

Fuera de la auditoría, encontrados al revisar: la poda de lo editado (07 fase 3) y el rename que
duplica (07 fase 4).

## Fuera del hito

Propuestas de la auditoría o de sus planes que no entran, con su motivo.

| Propuesta                                                             | Motivo                                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Panel de «red efectiva» (proxy, DNS, certificados)                    | Sin demanda medida. Lo único roto era el cierre sin causa: 04 fase 3                             |
| Mensaje suelto y botón (+) en Realtime                                | Ya se quitó a propósito. El resto del plan era especulativo                                      |
| Runner de colección en la ventana de Request                          | Es un hueco de producto ya anotado en `pendiente.md` §5, no un fallo                             |
| Escenarios de Realtime en la CLI                                      | Sin diseño: qué es un paso, qué espera, cuándo termina. Anotado en `pendiente.md` §5             |
| Selectores finos y dependencias transitivas al exportar               | Dirección más etiquetas, como `mandor run`, cubre lo pedido                                      |
| Parches y overlays sobre un contrato                                  | Un segundo formato que mantener; nadie lo pidió                                                  |
| Políticas de CI con flags nuevos                                      | `--strict` ya existe; más flags rozan «nada bloquea»                                             |
| Comparar contratos y clasificar rupturas                              | Hay herramientas dedicadas que leen el archivo que 08 deja                                       |
| Resumen para GitHub/GitLab, manifiesto de promoción, presupuestos p95 | JUnit y JSON ya salen de `mandor run`; el resto no tiene quién lo consuma                        |
| Pruebas de resistencia y estudio con usuarios                         | No es un plan de código. La memoria se mide ya en cada cambio                                    |
| Plazo del primer resultado de una suscripción                         | Cortaría suscripciones sanas que tardan en emitir                                                |
| Guardar el nombre de la operación GraphQL enviada                     | Nadie lo lee                                                                                     |
| Componer eventos de varios argumentos; responder ACK del servidor     | Se reciben y se muestran enteros (05); componerlos no se pidió                                   |
| `mandor import --check`                                               | El plan de importación no distingue «igual» de «actualización» donde no hay origen: daría falsos |
| Archivo de entregas (`--config`) y documento legible al exportar      | Se consultó y no se eligió; el documento legible es tema de docs                                 |
