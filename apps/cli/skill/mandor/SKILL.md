---
name: mandor
description: Work with API collections kept in Mandor through its CLI (`mandor`) and its MCP server (`mandor mcp`) - list, register, import, validate, run and test HTTP and GraphQL requests, and Realtime messages, GraphQL operations and connections. Use when the person asks to add or fix requests, import an OpenAPI, Postman or AsyncAPI document, run a collection and its tests, or run Mandor in CI.
---

# Mandor

Mandor keeps API collections as files in repos on the person's machine, and its two apps show
them: Request (HTTP and GraphQL requests) and Realtime (WebSocket, Socket.IO and GraphQL
connections, with the messages and GraphQL operations they send). You reach them two ways:

- **The `mandor` MCP tools**, when the person connected the server: read, register, delete,
  import and, if allowed, send. Prefer them for every change.
- **The `mandor` CLI** (`npx @usemandor/cli`), in a terminal or a CI job: list, run, import.

No `mandor` tools? The server is not connected. Give the person the command, and let them run it:
`claude mcp add mandor -- npx -y @usemandor/cli mcp`, with the flags of the table below they want.

Never edit Mandor's files by hand: both ways check what changed and save each change in the
history the app syncs. Never push or run git on them.

## Find

- MCP: `list_workspaces`, then `list_items` (`under` narrows it), then `get_item`. Also
  `list_environments`, `list_connections`, `list_docs` and `get_doc`. Ids are
  `<workspace id>/<path>`, exactly as listed: never build one.
- CLI: `mandor ls [address] --json`. An address joins the names the app shows with `/`, as in
  `"Payments/Orders/Create order"`, and a name keeps its own `/`:
  `"Payments/Orders/GET /orders/{id}"`. `ls` also prints each id for `--id`.

## Register

1. Read first. Every read and write answers a `hash`; each update and delete takes it back as
   `expectedHash`. Refused because the file changed? The person edited it: read again and decide
   with what is there now. Never retry with the old hash.
2. `create_collection` and `create_folder`, then `create_request` (HTTP) or
   `create_graphql_request` in Request, or `create_message`, `create_graphql_operation` and
   `create_connection` in Realtime. `update_request`, `update_graphql_request`, `update_message`,
   `update_graphql_operation` and `update_connection` change only the fields they name; a list you send replaces the whole list. Each update writes its own
   kind: a GraphQL request is never updated with `update_request`.
   A GraphQL request has no method and no body: it leaves as a POST of JSON, and its operation is
   `graphql: { query, variables, operationName }` (`variables` is JSON text; send the block
   whole). `schema` names a schema saved in the workspace, and without it the schema comes from
   introspection. A GraphQL request is a file `kind: graphql` with `url`, `headers`, `auth`,
   `graphql` and `schema`.
   Realtime speaks GraphQL over a socket: `create_connection` with `transport: graphql`, a
   `ws://` or `wss://` url and, if needed, the `graphql` group (`protocol`, `connectionParams`
   as JSON text, `ackTimeoutMs`, `schema`; send the group whole). A GraphQL operation (a query,
   a mutation or a subscription) is a file `kind: operation` with `graphql` (the same block of
   `query`, `variables` and `operationName`) and `description`. It has no url: the GraphQL
   connection that is open sends it, as an open socket sends a message. The CLI opens no socket;
   only the app sends.
3. Urls use the environment's variables: `{{baseUrl}}/orders/{id}`. A secret shows its name,
   never its value.
4. Made too many, or wrong ones? Delete your own: `delete_items` takes several ids, each with its
   hash; `delete_folder` takes an empty folder.

## Import

A whole API from one document, instead of request by request:

- MCP: `import_document`.
- CLI: `mandor import openapi.yaml --workspace Payments`; `--dry-run --json` first tells what it
  would do. Importing again updates what it wrote and keeps what the person edited.

## Validate a workspace file

A `*.mandor.yaml` file you wrote, to give to the person for their app: check it before you hand it
over, never after.

- CLI: `mandor validate file.mandor.yaml --json`. It reads that one file and nothing else, and
  exits 0 when the file meets the format, 1 when it does not, 2 when the command is wrong.
  Each problem has `severity`, `path` (the keys down to the field), `message`, `line` and
  `column`: fix the field at that line and run it again until `valid` is true.
- A key the format does not list is a warning, because the apps leave it out; `--strict` makes it
  an error. Fix those too: the person would lose what the key says.
- `mandor schema` prints the JSON Schema of the format, to read what a field takes.

## Run and test

Tests are scripts on the request: `scripts.onResponse.source` holds
`mandor.test('is 201', () => { mandor.expect(mandor.response.status).to.equal(201); })`.
`mandor.expect` is a subset of chai's `expect`; `mandor.response.json()` and `mandor.response.text()` read
the body.

- MCP: `send_request` sends one request and answers `status`, `tests`, `verified` and `response`
  (the body cut at 32 KB, marked `truncated`), and `graphqlErrors` when a GraphQL answer said
  something went wrong inside its 200. `run_collection` runs a collection or folder in order and
  answers each request's tests, `verified` and `failure`, and `totals.unverified`. The loop:
  register, send, read the tests, fix, send again. `variables` holds values for that send only; a
  destination they move gets no secret and no token.
- CLI: `mandor run "Payments/Orders" --env Staging --json`, with `--tags`, `--bail`, `--strict` and
  `--var name=value`. Exit 0: nothing failed; 1: a request or a test failed, and with `--strict`
  also a request no test checked that answered 400 or more, or with errors of GraphQL; 2: the
  command is wrong, or the address reaches no request; 130: Ctrl+C, a SIGTERM or a closed terminal
  cut it.
- `skippedScripts` not empty: those scripts did not run, and their tests were not checked. Say
  so; never report them as passing.

### What passing means

`passed` is true when a request answered and no test failed. A request no test checked passes too,
whatever it answered: its `verified` is false, and `totals.unverified` and the terminal's
`not verified` count it. Never say such a request was checked; read its `status` and
`graphqlErrors` yourself, or run again with `strict: true` (CLI: `--strict`), which fails it with
`failure: "status"` or `"graphql-errors"`. A request a test checked is judged by its tests alone.
`--strict` with `--no-scripts` is refused: no test would run. Over MCP, without `--allow-scripts`
no test runs either, so every request is unverified. The JSON report starts with `reportVersion`;
its fields stay, and new ones are only added.

## CI

```yaml
- run: npx @usemandor/cli run "Payments/Orders" --repo collections --env Staging --out reports
  env:
      MANDOR_VAR_API_TOKEN: ${{ secrets.API_TOKEN }}
```

`--repo` points at a checkout of the repo the work syncs to; `--out` writes
`mandor-results.json` and `mandor-junit.xml`. A secret comes only from `MANDOR_VAR_<NAME>` (the
name in capitals, `api-key` is `MANDOR_VAR_API_KEY`) or `--var`, out of the CI's secrets.

## What the person allowed the MCP server

| Flag                  | Without it                                           |
| --------------------- | ---------------------------------------------------- |
| `--allow-execute`     | `send_request` and `run_collection` do not exist     |
| `--allow-secrets-env` | a secret has no value: `{{name}}` is sent as written |
| `--allow-scripts`     | scripts do not run; `skippedScripts` lists them      |

If what you need is off, tell the person which flag opens it. Do not get around it with
`mandor run` in a shell unless they ask you to.

## Never

- Ask for a secret's value, or write one into an item, header, script or CI file. You read
  `[redacted]`; secrets live in the app, in `MANDOR_VAR_*` or in the CI's secrets.
- Send to a url the person did not ask for: a send goes to the url written in the item.
