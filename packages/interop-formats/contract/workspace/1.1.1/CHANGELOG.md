# 1.1.1 — A repeated id is refused.

The same file as 1.1.0, version 1. A patch: the schema's shape does not change, a description does.

- The id of an environment, of a connection and of a GraphQL schema, and the name of a doc, are
  each unique in their list, without telling upper from lower case. Each one names a file, and on
  Windows and macOS `Staging` and `staging` are the same file: accepting two would write the
  second over the first. A file that repeats one was valid before and is refused now, naming the
  value. A JSON Schema cannot say "unique by a field", so a validator of the schema accepts such a
  file; the apps and `mandor validate` refuse it.
- Four files in `conformance/invalid/` cover it: `environment-id-repeated`,
  `connection-id-repeated`, `graphql-schema-id-repeated` and `doc-name-repeated`.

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
