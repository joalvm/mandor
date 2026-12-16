<div align="center">

<img src="apps/sync/resources/icon.png" width="88" alt="Mandor Request" />&nbsp;&nbsp;&nbsp;<img src="apps/async/resources/icon.png" width="88" alt="Mandor Realtime" />

# Mandor

**Clientes de API que viven en tu disco.**

Sin cuenta. Sin nube nuestra. Sin telemetría.<br />
Tus requests, sockets y secretos se quedan en tu máquina, en archivos que puedes leer.

[English](README.md) · **Español** · [Sitio web](https://joalvm.github.io/mandor/es/) · [Patrocina](#patrocina-mandor)

</div>

---

> [!NOTE]
> **Instaladores sin firmar.** Los instaladores todavía no llevan certificado de firma de código:
> Windows y macOS preguntan una vez antes de abrirlos. [Instalar](#instalar) dice cómo, y cómo
> comprobar que un archivo es el que construyó este repositorio. Para enterarte de cada release:
> **Watch → Custom → Releases**.

## Por qué Mandor

Casi todos los clientes de API empezaron como herramientas y terminaron como plataformas: un
login antes del primer request, tus colecciones en la nube de otro, un plan de pago para lo que
ayer usabas gratis.

Mandor va en la otra dirección.

- **Abres y trabajas.** No hay registro, porque no hay nada en qué registrarse.
- **Tu trabajo son archivos.** YAML y Markdown planos en una carpeta tuya. Los lees, los comparas,
  los respaldas; borras la app y te quedas con todo.
- **Sincronización de equipo sin proveedor.** Apuntas un workspace a un repositorio que ya tienes
  y Mandor lo mantiene al día en segundo plano, con tus credenciales. Sin comandos, sin jerga, sin
  licencias por persona.
- **Dos apps enfocadas en vez de una saturada.** Un request y un socket vivo son trabajos
  distintos. Cada uno tiene un banco de trabajo hecho a su medida.

## Dos apps, una familia

|                                                               |                                                                                                                                                                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| <img src="apps/sync/resources/icon.png" width="64" alt="" />  | **Mandor Request** — para todo lo que responde una vez.<br />HTTP y GraphQL, con historial, cookies, OAuth 2.0, ejemplos de respuesta, validación por esquema y snippets de código. Importa OpenAPI, Postman, HAR y curl.      |
| <img src="apps/async/resources/icon.png" width="64" alt="" /> | **Mandor Realtime** — para todo lo que sigue hablando.<br />WebSocket y Socket.IO (v2 a v4, con acknowledgements), con registro de actividad en vivo, reconexión, grabación de sesiones y esquema por mensaje. Habla AsyncAPI. |

Comparten colecciones, entornos, docs y sincronización, y se instalan por separado. Usa una o las
dos.

## Qué trae

**Colecciones que cargan su contexto.** Las carpetas guardan sus propios docs, variables, auth y
headers, y todo lo que cuelga de ellas los hereda.

**Entornos y variables.** `{{variables}}` en cualquier parte, resueltas por entorno. Marcas un
valor como secreto y va al almacenamiento seguro de tu sistema operativo: nunca se escribe en tus
archivos y nunca se sincroniza.

**Sincronización en la que no hay que pensar.** Los cambios de dos personas se unen campo por
campo. Si ambas editaron lo mismo, Mandor muestra las dos versiones lado a lado y tú eliges. Nunca
pisa el historial del otro lado.

**Scripts, en sandbox.** JavaScript antes y después de un request para firmar, encadenar o
comprobar. Corren en un sandbox aislado: sin sistema de archivos, sin módulos, sin acceso a la app. Un
script que llegó de otra persona no corre hasta que lo apruebas en tu máquina.

**Trae tu trabajo contigo.** Importa y exporta workspaces completos de Postman, Insomnia y Bruno,
además de documentos OpenAPI y AsyncAPI.

**Docs junto a las llamadas.** Las páginas Markdown viven en el workspace, al lado de los requests
que explican.

**Una herramienta de escritorio de verdad.** Pestañas, paneles divididos, paleta de comandos y navegación
pensada para el teclado. En español e inglés.

## Tus datos, a la vista

```text
mandor.yaml
workspaces/
  pagos/
    collections/     requests y eventos, un archivo cada uno
    environments/    variables por entorno, sin los secretos
    connections/     sockets (Mandor Realtime)
    docs/            páginas Markdown
```

Sin base de datos, sin binarios opacos, sin candado. Si Mandor desapareciera mañana, tu trabajo
seguiría abriendo en cualquier editor de texto.

## Correr en terminal y CI

`mandor`, la línea de comandos, corre las colecciones de Mandor Request con sus scripts y tests, y
sale con un código que dice cómo fue. Necesita Node 22.19 o posterior.

```sh
npm install -g @usemandor/cli
mandor ls                                  # cada workspace de esta máquina, con nombres e ids
mandor run "Pagos/Pedidos" --env Staging
```

Desde cualquier carpeta lee lo que las apps muestran en esta máquina. En una máquina sin ellas,
como un job de CI, apúntalo con `--repo` a la carpeta donde se sincroniza tu trabajo. Los secretos
llegan solo de `--var` o de variables llamadas `MANDOR_VAR_<NOMBRE>`, y ningún reporte los
imprime. En GitHub Actions:

```yaml
- uses: actions/checkout@v7
  with:
      repository: acme/api-collections # donde se sincroniza tu trabajo de Mandor
      path: collections
      token: ${{ secrets.COLLECTIONS_TOKEN }}
- uses: actions/setup-node@v7
  with:
      node-version: 22
- run: npx @usemandor/cli run "Pagos/Pedidos" --repo collections --env Staging --out reports
  env:
      MANDOR_VAR_API_TOKEN: ${{ secrets.API_TOKEN }}
- uses: actions/upload-artifact@v7
  if: always()
  with:
      name: mandor-reports
      path: reports # mandor-results.json y mandor-junit.xml
```

En una terminal el reporte se dibuja en vivo y con color; `--json` imprime en su lugar un
documento JSON para un programa. `mandor run --help` lista cada opción.

## Usar con agentes

`mandor mcp` sirve los workspaces de esta máquina a un agente de IA por MCP: los lee, crea y
actualiza colecciones, requests, mensajes y conexiones, importa documentos de API y borra lo que
hizo. Cada edición comprueba que nada cambió desde que el agente lo leyó, y queda en la historia
que Mandor sincroniza. Agrégalo a tu agente una vez:

```sh
claude mcp add mandor -- npx -y @usemandor/cli mcp
```

Nada sale a la red si no lo permites:

| Flag                  | Deja al agente                                                     |
| --------------------- | ------------------------------------------------------------------ |
| `--allow-execute`     | enviar requests y correr colecciones, a la url escrita en cada una |
| `--allow-secrets-env` | enviar secretos, leídos de `MANDOR_VAR_<NOMBRE>` del servidor      |
| `--allow-scripts`     | correr los scripts y tests de lo que envía                         |

El valor de un secreto nunca llega al agente. La skill `mandor` le enseña al agente a trabajar con
Mandor por el servidor y por la línea de comandos. Instálala desde [skills.sh](https://skills.sh)
como cualquier skill; agrega `-g` para usarla en todo proyecto:

```sh
npx skills add joalvm/mandor
```

## Principios

- **Local primero.** Todo funciona sin conexión, para siempre. Nada que hoy funcione en local
  pasará a exigir un servidor.
- **Sin cuenta.** Ni ahora, ni después como venta adicional.
- **Sin telemetría.** Las apps no envían nada sobre ti ni sobre tu trabajo. Además del tráfico que
  tú envías, solo preguntan a GitHub si hay una versión nueva, y en modo **Manual** ni eso hasta
  que lo pidas.
- **Los secretos no se mueven.** Un valor que marcas como secreto nunca sale de tu máquina.
- **Nada corre a tus espaldas.** El código que no escribiste no se ejecuta hasta que lo dices.

## Plataformas

Windows (instalador), macOS (dmg) y Linux (AppImage, deb). Las actualizaciones llegan por canales
estable y beta, y tú eliges cuál; una instalación de una beta sigue las betas hasta que eliges
estable. En Windows y desde el AppImage la app se actualiza sola. En macOS y desde el deb te avisa
de la versión nueva y abre la página para descargarla.

## Instalar

Mandor está en beta, y cada release hasta hoy lo es. Una app instalada como 0.1.0 sigue el canal
estable: elige **Beta** en **Ajustes → Actualizaciones** para recibir las próximas.

Cada app tiene sus propios releases: la [web](https://joalvm.github.io/mandor/es/#download) ofrece
el último de **Mandor Request** y de **Mandor Realtime**, y
[Releases](https://github.com/joalvm/mandor/releases) los lista todos. Mientras las apps no lleven
certificado, el sistema pregunta antes del primer arranque:

- **Windows.** SmartScreen dice que protegió tu PC: elige **Más información → Ejecutar de todas
  formas**. Con Control inteligente de aplicaciones activado, Windows no ejecuta ninguna app sin
  firma.
- **macOS.** El primer arranque se rechaza. Abre **Ajustes del Sistema → Privacidad y seguridad**
  y elige **Abrir igualmente** junto al nombre de la app. Pregunta una sola vez.
- **Linux.** Haz ejecutable el AppImage y ábrelo, o instala el deb con
  `sudo apt install ./<archivo>.deb`.

Cada release lleva `SHA256SUMS` y una atestación de procedencia: GitHub firma que cada archivo
salió del workflow de release de este repositorio, en ese tag. Con la
[CLI de GitHub](https://cli.github.com):

```sh
gh attestation verify <archivo> --repo joalvm/mandor
```

## Patrocina Mandor

Mandor es gratis y lo seguirá siendo. Lo construye y mantiene una sola persona en su tiempo libre.
Si te ahorra tiempo a ti o a tu equipo,
[patrocinarlo en GitHub](https://github.com/sponsors/joalvm) lo mantiene en marcha. El patrocinio
paga:

- **Instaladores firmados.** Una cuenta de desarrollador de Apple y un certificado de firma de
  código para Windows, para que el sistema deje de advertirte antes del primer arranque.
- **Tiempo para mantener dos apps y una línea de comandos** en Windows, macOS y Linux.

Un patrocinio único ayuda tanto como uno mensual, y una empresa puede patrocinar desde su
organización de GitHub, con su logo en este README. ¿No puedes patrocinar? Una estrella, un
reporte de error o recomendarlo a un colega también ayuda.

## Contribuir

Los pull requests son bienvenidos. [CONTRIBUTING.md](CONTRIBUTING.md) explica cómo está
organizado el código y qué gates tiene que pasar un cambio; tu primer pull request te pide firmar
el [CLA](CLA.md). Cómo funcionan los scripts y qué permite su sandbox: [SCRIPTS.md](SCRIPTS.md).
Las vulnerabilidades se reportan en privado, como describe [SECURITY.md](SECURITY.md).

## Código abierto

Mandor es software libre bajo la [GNU Affero General Public License v3.0 only](LICENSE).
Copyright (C) 2026 Alejandro Vilchez.

Los issues están abiertos: cuéntanos en qué falla tu cliente actual.

Los nombres y logos son marcas y no están cubiertos por la licencia: ver
[TRADEMARKS.md](TRADEMARKS.md).
