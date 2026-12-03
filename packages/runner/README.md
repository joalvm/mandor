# `@mandor/runner`

El motor que corre un request sin ventana: lo usan el proceso principal de las dos apps y la línea de comandos. No conoce Electron ni el disco de datos de la app; lo que es del escritorio (aprobaciones de scripts, interruptor, entorno que escribe con git, registro) entra por parámetro.

## Qué hay

| Carpeta                    | Qué hace                                                                                                                                                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`secret/`](src/secret/)   | Los secretos que aprendió el proceso (`rememberSessionSecrets`, `sessionSecrets`) y la ocultación que todo borde hace antes de escribir (`redactMessage`, `answerRedactor`…). Estado de módulo: un proceso, una sesión. |
| [`script/`](src/script/)   | La cadena de scripts de un envío (`runChain`), los workers donde corre el motor (`newScriptSlots`, `startScriptWorker`) y la memoria de lo que fijan (`createScriptVariables`).                                         |
| [`testing/`](src/testing/) | Un worker de scripts sin hilo, con el motor real, solo para tests.                                                                                                                                                      |

## Cadena de scripts

`runChain(run, deps)` corre en orden los scripts de un envío sobre la foto que dejó el anterior; el primer error corta la cadena y lo que un script fijó se guarda si terminó limpio. `ChainDeps` trae lo que el llamador decide:

- `approvals` (`ScriptApprovals`): qué scripts aprobó esta máquina. El escritorio las guarda en su carpeta de datos.
- `scriptsSwitch`: si los scripts de esta máquina corren.
- `environment` (`ChainEnvironment`, opcional): dónde van los valores cuyo nombre declara el entorno de la corrida; sin él, memoria.
- `startChain`: los workers. La app los crea con `newScriptSlots` apuntando a su bundle de `@mandor/runner/script-worker`.
- `logger` (`ChainLogger`): lo que la persona no ve, como una trampa del motor.

Todo lo que vuelve (`ChainResult`) sale con los secretos de la sesión tapados.

## Subrutas

| Importación                            | Exports                      | Uso                                                                                     |
| -------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------- |
| `@mandor/runner/script-worker`         | `serveScripts`               | La entrada del worker de scripts: único archivo, fuera de `script`, que carga el motor. |
| `@mandor/runner/testing/script-worker` | `startInProcessScriptWorker` | El mismo contrato que `startScriptWorker`, sin hilo; solo tests.                        |

Depende de `@mandor/schema`, `@mandor/script` y `@mandor/vars`.
