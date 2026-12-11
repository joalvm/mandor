import { GRAPHQL_REQUEST_ITEM_KIND } from './graphql-request-item-kind.js';
import { REQUEST_ITEM_KIND } from './request-item-kind.js';
import { type SendableItem, sendableItemSchema } from './sendable-item.js';

type Fields = Readonly<Record<string, unknown>>;

/**
 * An item as it reads today: its kind, the flat fields its file keeps beside the envelope, and
 * whether reading it changed what the file says (whoever hashed the file hashes it again).
 */
export type CurrentItem = { kind: string; fields: Record<string, unknown>; converted: boolean };

type Operation = { query: string; variables: string; operationName?: string };

/** How a record that held the operation as its body holds it in its current form. */
type Holding = (operation: Operation, holder: Fields) => Record<string, unknown>;

/** The keys a request read as GraphQL no longer has: it leaves by POST and sends its operation. */
const DROPPED_BY_GRAPHQL = ['method', 'body'] as const;

function isRecord(value: unknown): value is Fields {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function textOf(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

/** The operation a body of type `graphql` holds; nothing for any other body. */
function operationOf(body: unknown): Operation | undefined {
    if (!isRecord(body) || body['type'] !== 'graphql') {
        return undefined;
    }

    const name = textOf(body['operationName']);

    return {
        query: textOf(body['query']),
        variables: textOf(body['variables']),
        ...(name === '' ? {} : { operationName: name }),
    };
}

function sentByPost(fields: Fields): boolean {
    const method = fields['method'];

    return typeof method === 'string' && method.toUpperCase() === 'POST';
}

/**
 * The JSON that carries the operation the way it was sent: query and name as JSON strings, the
 * variables as written, `{{var}}` included, since they resolve on the way out like any body.
 */
function jsonContentOf({ query, variables, operationName }: Operation): string {
    const members = [
        `"query": ${JSON.stringify(query)}`,
        ...(operationName === undefined
            ? []
            : [`"operationName": ${JSON.stringify(operationName)}`]),
        ...(variables.trim() === '' ? [] : [`"variables": ${variables.trim()}`]),
    ];

    return `{\n${members.map((member) => `    ${member}`).join(',\n')}\n}`;
}

/** The record without one key: what a GraphQL request no longer holds. */
function without(record: Fields, key: string): Fields {
    return Object.fromEntries(Object.entries(record).filter(([each]) => each !== key));
}

/** A GraphQL request keeps its operation in a key of its own, and has no body. */
function asGraphql(operation: Operation, holder: Fields): Record<string, unknown> {
    return { ...without(holder, 'body'), graphql: operation };
}

/** A request that stays HTTP keeps its operation as the JSON body it leaves as. */
function asJson(operation: Operation, holder: Fields): Record<string, unknown> {
    return { ...holder, body: { type: 'json', content: jsonContentOf(operation) } };
}

/** An example that changed the operation changes it the same way its request now holds it. */
function exampleIn(example: unknown, holding: Holding): unknown {
    if (!isRecord(example) || !isRecord(example['request'])) {
        return example;
    }

    const operation = operationOf(example['request']['body']);

    return operation === undefined
        ? example
        : { ...example, request: holding(operation, example['request']) };
}

function withExamples(fields: Record<string, unknown>, holding: Holding): Record<string, unknown> {
    const examples = fields['examples'];

    if (!Array.isArray(examples)) {
        return fields;
    }

    return { ...fields, examples: examples.map((example) => exampleIn(example, holding)) };
}

/** The operation of an old request of HTTP whose body was GraphQL, before it had a kind of its own. */
function oldOperationOf(kind: string, fields: Fields): Operation | undefined {
    return kind === REQUEST_ITEM_KIND ? operationOf(fields['body']) : undefined;
}

/**
 * The item as today reads it. A request of HTTP with a GraphQL body is how releases before the
 * GraphQL request wrote one: by POST it is a GraphQL request; by any other method it stays HTTP
 * with the JSON it sent as its body. Every other key stays as the file has it, and anything else
 * reads as it is. This is the one place that converts: the disk, the imports and the session all
 * read through here, and reading never writes.
 */
export function currentItemOf(kind: string, fields: Fields): CurrentItem {
    const operation = oldOperationOf(kind, fields);

    if (operation === undefined) {
        return { kind, fields: { ...fields }, converted: false };
    }

    if (!sentByPost(fields)) {
        return { kind, fields: withExamples(asJson(operation, fields), asJson), converted: true };
    }

    return {
        kind: GRAPHQL_REQUEST_ITEM_KIND,
        fields: withExamples(asGraphql(operation, without(fields, 'method')), asGraphql),
        converted: true,
    };
}

/** The kind an item reads as: an old request with a GraphQL body sent by POST is `graphql`. */
export function effectiveItemKind(kind: string, fields: Fields): string {
    return currentItemOf(kind, fields).kind;
}

/** The keys of the file the current form of the item drops: the first write takes them out. */
export function droppedKeysOf(kind: string, fields: Fields): readonly string[] {
    return effectiveItemKind(kind, fields) === kind ? [] : DROPPED_BY_GRAPHQL;
}

/**
 * The item typed, read in its current form; `fields` are the flat fields, name included.
 * Nothing when its kind does not leave over HTTP or its fields do not read.
 */
export function sendableItemOf(kind: string, fields: Fields): SendableItem | undefined {
    const current = currentItemOf(kind, fields);
    const read = sendableItemSchema.safeParse({ ...current.fields, kind: current.kind });

    return read.success ? read.data : undefined;
}
