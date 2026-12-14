# H15 — Confianza profesional

Sale de una auditoría adversarial del producto (2026-12-13). Cada hallazgo y cada solución se
comprobó contra el código antes de entrar: lo que el código ya hacía, lo que choca con una
decisión cerrada y lo que no tenía un fallo detrás quedó fuera, y está listado abajo con su
motivo. A lo confirmado se sumó lo que la revisión del código encontró por su cuenta.

El hito no añade superficies. Endurece las que hay: que una reconexión no repita una
escritura, que una conexión se recupere sola, que un error diga qué pasó, que importar y
exportar no pierda nada sin decirlo, que un verde de la CLI signifique algo y que el formato
propio sea un contrato que otros puedan leer y validar.

| Plan                                       | Entrega                                                                                    | Prerequisitos | Estado    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------- | --------- |
| [01](01-realtime-no-repite-escrituras.md)  | Tras reconectar solo se reanudan las suscripciones; queries y mutations nunca se repiten   | ninguno       | hecho     |
| [02](02-conexiones-estables.md)            | Conectar se cancela, la conexión revive al volver la red y un test de caos lo sostiene     | 01            | pendiente |
| [03](03-sesion-realtime-legible.md)        | Operaciones vivas distinguibles, eventos tardíos con nombre y actividad que dice qué soltó | 01            | pendiente |
| [04](04-errores-que-dicen-que-paso.md)     | Cada fallo de GraphQL, de URL y de envío cortado tiene su código y su texto                | 01            | pendiente |
| [05](05-graphql-variables-y-operacion.md)  | El editor revisa las variables contra la operación y nombra la que corre                   | ninguno       | pendiente |
| [06](06-intercambio-sin-perdida.md)        | Cada formato vuelve igual o declara lo que pierde; un archivo roto da un error con nombre  | ninguno       | pendiente |
| [07](07-cli-veredicto-fiable.md)           | La CLI dice qué comprobó y qué no, con `--strict` y un solo veredicto en los informes      | ninguno       | en curso  |
| [08](08-formato-contrato-estricto.md)      | El archivo de workspace se lee con tipos estrictos y errores con línea y columna           | 06            | pendiente |
| [09](09-formato-json-schema-y-validate.md) | JSON Schema generado, casos de conformidad, `mandor validate` y `mandor schema`            | 08            | pendiente |
| [10](10-formato-publicado.md)              | El contrato se publica en la web con revisiones congeladas                                 | 09            | pendiente |
| [11](11-copiar-diagnostico.md)             | «Copiar diagnóstico» sin telemetría y plantilla de issue                                   | ninguno       | pendiente |
| [12](12-seguimiento-graphql.md)            | Cargas perezosas esperadas, nombres repetidos resueltos y margen de heap al arrancar       | ninguno       | hecho     |

Orden sugerido: 01 → 02 → 03 → 04 (comparten los archivos del gestor de conexiones y los
códigos de error), 12 en cualquier momento antes de 05 (su guard de cargas perezosas atrapa lo
que 05 añada), luego 05, 06, 07, 08 → 09 → 10 y 11.

## Lo que la auditoría pedía y no entra

| Propuesta                                                          | Motivo                                                                                             |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Constructor de queries, insertar campos desde la documentación     | Decisión cerrada: editor y documentación al estilo GraphiQL, sin constructor                       |
| Aviso o confirmación al repetir una suscripción idéntica           | Nada bloquea al usuario. El plan 03 las hace distinguibles                                         |
| Fijar la operación que corre, marcar la respuesta como vieja       | GraphiQL corre la del cursor. El plan 05 muestra cuál es                                           |
| Caché de schema aislada por contexto de autenticación              | La caché compartida por endpoint fue una decisión deliberada; sin un fallo que la contradiga       |
| Tiempos de HTTP por fase                                           | Ya existen                                                                                         |
| Origen y hora del schema; conservar el schema si falla el refresco | Ya existen                                                                                         |
| Pausar los reintentos sin red                                      | Lo cubre revivir al volver la red (plan 02), sin un estado más                                     |
| `mandor run --dry-run`                                             | Lo cubre `mandor validate` (plan 09)                                                               |
| Chequeo del contrato en `release.yml`                              | `release` sale de `main` en verde y verify ya lo comprueba en cada PR                              |
| `mandor schema export --format … --version …`                      | Hay un formato y una versión que se escribe: `mandor schema` sin opciones                          |
| Borrador compartido entre transportes, primer envío guiado         | Sin fallo detrás: opinión de diseño                                                                |
| Matriz de pruebas HTTP sin hallazgo                                | Request crea un agente por envío: no hay socket viejo que reutilizar. Sin fallo, no hay plan       |
| Estudios de uso, pruebas de 8 horas, puntuaciones                  | Proceso, no producto. El test de caos del plan 02 y los presupuestos de arranque cubren lo medible |

Lo que sí vale y no cabe aquí pasó a [pendiente.md](../../specs/pendiente.md): comparar dos
versiones de un schema GraphQL y revisar las operaciones guardadas contra él.
