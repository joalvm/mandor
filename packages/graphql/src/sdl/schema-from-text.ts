import {
    buildASTSchema,
    GraphQLError,
    Kind,
    parse,
    printSchema,
    validateSchema,
    type DocumentNode,
    type GraphQLSchema,
} from 'graphql';

import { errorMessage } from '../error-message.js';
import { schemaOf } from '../introspection/schema-of.js';
import { isRecord } from '../is-record.js';

/** The most a schema can weigh, in UTF-8 bytes. Whoever reads the bytes (main) applies it. */
export const MAX_SCHEMA_BYTES = 16 * 1_048_576;

/** Why a text holds no schema. */
export type SchemaRefusal = 'empty' | 'not-json' | 'no-schema' | 'invalid';

/** A schema read from a text, with the SDL that names it on disk, or why the text holds none. */
export type SchemaFromText =
    | { ok: true; schema: GraphQLSchema; sdl: string }
    | { ok: false; refusal: SchemaRefusal; detail?: string };

type Parsed<T> = { ok: true; value: T } | { ok: false; detail: string };

/** What only a query document holds: a schema file with one of these is something else. */
const EXECUTABLE_KINDS: ReadonlySet<string> = new Set([
    Kind.OPERATION_DEFINITION,
    Kind.FRAGMENT_DEFINITION,
]);

const NOT_A_SCHEMA = 'The document holds operations, not a schema';

function refused(refusal: SchemaRefusal, detail?: string): SchemaFromText {
    return detail === undefined ? { ok: false, refusal } : { ok: false, refusal, detail };
}

/** What a failure says, with the place in the text it points at when it points at one. */
function described(error: unknown): string {
    const at = error instanceof GraphQLError ? error.locations?.[0] : undefined;

    if (at === undefined) {
        return errorMessage(error);
    }

    return `${errorMessage(error)} (${String(at.line)}:${String(at.column)})`;
}

function parsedJson(text: string): Parsed<unknown> {
    try {
        return { ok: true, value: JSON.parse(text) };
    } catch (error) {
        return { ok: false, detail: errorMessage(error) };
    }
}

function parsedSdl(text: string): Parsed<DocumentNode> {
    try {
        return { ok: true, value: parse(text) };
    } catch (error) {
        return { ok: false, detail: described(error) };
    }
}

function builtSdl(document: DocumentNode): Parsed<GraphQLSchema> {
    try {
        return { ok: true, value: buildASTSchema(document) };
    } catch (error) {
        return { ok: false, detail: described(error) };
    }
}

/** The first message of the `errors` a server answered with, when it can be read. */
function firstErrorOf(json: unknown): string | undefined {
    const errors: unknown[] = isRecord(json) && Array.isArray(json['errors']) ? json['errors'] : [];
    const first: unknown = errors[0];

    return isRecord(first) && typeof first['message'] === 'string' ? first['message'] : undefined;
}

/** The introspection inside an answer of a server (`{ data: { __schema } }`) or bare. */
function introspectionIn(json: unknown): unknown {
    if (isRecord(json) && isRecord(json['data']) && '__schema' in json['data']) {
        return json['data'];
    }

    return isRecord(json) && '__schema' in json ? json : undefined;
}

function fromJson(text: string): SchemaFromText {
    const json = parsedJson(text);

    if (!json.ok) {
        return refused('not-json', json.detail);
    }

    const introspection = introspectionIn(json.value);

    if (introspection === undefined) {
        return refused('no-schema', firstErrorOf(json.value));
    }

    const built = schemaOf(introspection);

    return built.ok
        ? { ok: true, schema: built.schema, sdl: printSchema(built.schema) }
        : refused('invalid', built.message);
}

function fromSdl(text: string): SchemaFromText {
    const document = parsedSdl(text);

    if (!document.ok) {
        return refused('invalid', document.detail);
    }

    if (document.value.definitions.some((definition) => EXECUTABLE_KINDS.has(definition.kind))) {
        return refused('invalid', NOT_A_SCHEMA);
    }

    const built = builtSdl(document.value);

    if (!built.ok) {
        return refused('invalid', built.detail);
    }

    const [broken] = validateSchema(built.value);

    return broken === undefined
        ? { ok: true, schema: built.value, sdl: text }
        : refused('invalid', described(broken));
}

/**
 * A schema read from the text of a file: SDL, kept as it came, or the JSON of an introspection
 * (an answer of a server or the bare `__schema`), kept as the SDL it prints to. A text that holds
 * no schema is refused with the reason, never thrown: it is a file the user chose, not ours to
 * trust. Its size is not measured here; whoever reads the bytes cuts them first.
 */
export function schemaFromText(text: string): SchemaFromText {
    const start = text.trimStart();

    if (start === '') {
        return refused('empty');
    }

    return start.startsWith('{') ? fromJson(text) : fromSdl(text);
}
