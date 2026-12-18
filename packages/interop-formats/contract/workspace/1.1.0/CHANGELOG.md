# 1.1.0 — Url encoding can be switched off.

The same file as 1.0.0, version 1, with one optional key in two places. A file without it reads as
before.

- `settings.encodeUrl` of a request, and `handshake.encodeUrl` of a connection: `false` sends the
  query rows and the path parameters as typed, encoding only what a request cannot hold. Left out,
  the url is encoded when it is sent.

## What it covers

- `workspace.schema.json`: the JSON Schema (Draft 7) of the file, one branch for each app. It is
  what `mandor schema` writes.
- `examples/`: the complete file each app writes, ready to copy.
- `conformance/`: files a reader must accept and files it must refuse, and `cases.json`, which says
  of each one whether it is valid and where its first problem is. A refusal marked
  `schemaCannotSay` breaks a rule about a value that a JSON Schema cannot say: a validator of the
  schema accepts that file, and a reader of the format refuses it.
- `SHA256SUMS`: the sum of every other file of the revision, as `sha256sum` writes it.
- `LICENSE`: Apache-2.0, the license of everything in this folder.

## What does not change

A published revision never changes. A correction, a new optional key or a new format is another
revision, published at its own address.

## Re-issued at usemandor.com

This revision first went out at `https://joalvm.github.io/mandor/schemas/workspace/1.1.0/`. It is
published at `https://usemandor.com/schemas/workspace/1.1.0/` now, and the `$id` of its
`workspace.schema.json` says so. That value is the only thing that changed: every other byte of
the revision is as it went out, and a file that was valid against it before is valid now.
