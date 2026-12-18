# 1.0.0 — First published revision of the workspace format, version 1.

The contract of the file a workspace is exported to and imported from: the `.mandor.yaml` of
Mandor Request and Mandor Realtime, with `formatVersion: 1`.

The 0.1.0 releases of both apps came out before this contract and write `formatVersion: 2` in the
same file. A later release reads one of theirs once that line says `1`.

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

This revision first went out at `https://joalvm.github.io/mandor/schemas/workspace/1.0.0/`. It is
published at `https://usemandor.com/schemas/workspace/1.0.0/` now, and the `$id` of its
`workspace.schema.json` says so. That value is the only thing that changed: every other byte of
the revision is as it went out, and a file that was valid against it before is valid now.
