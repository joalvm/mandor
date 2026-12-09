import { buildASTSchema, introspectionFromSchema, parse, printSchema } from 'graphql';
import { describe, expect, it } from 'vitest';

import { schemaFromText } from '../../src/sdl/schema-from-text.js';

/** A schema as a server publishes it: descriptions, comments, CRLF and an extension. */
const SDL = [
    '"""',
    'The root of every read.',
    '"""',
    'type Query {',
    '  # who asks',
    '  user(id: ID!): User',
    '}',
    '',
    '"""A person."""',
    'type User {',
    '  id: ID!',
    '  name: String',
    '}',
    '',
    'extend type Query {',
    '  users: [User!]!',
    '}',
    '',
].join('\r\n');

const INTROSPECTION = introspectionFromSchema(buildASTSchema(parse(SDL)));

function refusalOf(text: string): { refusal: string; detail?: string } {
    const result = schemaFromText(text);

    if (result.ok) {
        throw new Error('The text was read as a schema');
    }

    return result.detail === undefined
        ? { refusal: result.refusal }
        : { refusal: result.refusal, detail: result.detail };
}

describe('reading a schema from the text of SDL', () => {
    it('builds the schema and keeps the text as it came, byte for byte', () => {
        const result = schemaFromText(SDL);

        expect(result.ok).toBe(true);
        expect(result.ok && result.sdl).toBe(SDL);
        expect(result.ok && Object.keys(result.schema.getQueryType()?.getFields() ?? {})).toEqual([
            'user',
            'users',
        ]);
    });

    it('refuses a text that does not parse, with the message and where it broke', () => {
        const { refusal, detail } = refusalOf('type Query {\n  user: User\n');

        expect(refusal).toBe('invalid');
        expect(detail).toMatch(/^Syntax Error: .+ \(3:1\)$/);
    });

    it.each([
        ['an operation', 'query Me { user(id: "1") { id } }'],
        ['a fragment', 'fragment Basics on User { id }'],
    ])('refuses a document that holds %s: it is no schema', (_name, text) => {
        expect(refusalOf(text)).toEqual({
            refusal: 'invalid',
            detail: 'The document holds operations, not a schema',
        });
    });

    it('refuses a schema that names a type it does not define', () => {
        const { refusal, detail } = refusalOf('type Query { user: Missing }');

        expect(refusal).toBe('invalid');
        expect(detail).toContain('Missing');
    });

    it('refuses a schema without a root to read from', () => {
        expect(refusalOf('type User { id: ID }')).toEqual({
            refusal: 'invalid',
            detail: 'Query root type must be provided.',
        });
    });

    it('refuses a schema that breaks its own rules, saying where', () => {
        const { refusal, detail } = refusalOf(
            'type Query { a: T }\ninterface I { a: String }\ntype T implements I { b: String }',
        );

        expect(refusal).toBe('invalid');
        expect(detail).toMatch(/I\.a.+\(\d+:\d+\)$/);
    });
});

describe('reading a schema from the JSON of introspection', () => {
    it.each([
        ['as the answer of a server', { data: INTROSPECTION }],
        ['as the bare introspection', INTROSPECTION],
    ])('builds the schema %s and keeps it as printed SDL', (_name, value) => {
        const result = schemaFromText(`  \n${JSON.stringify(value, null, 2)}`);

        expect(result.ok).toBe(true);
        expect(result.ok && result.sdl).toBe(printSchema(buildASTSchema(parse(SDL))));
    });

    it('refuses JSON that does not parse, with what the parser said', () => {
        const { refusal, detail } = refusalOf('{ "data": ');

        expect(refusal).toBe('not-json');
        expect(detail).not.toBe('');
        expect(detail).toBeDefined();
    });

    it('refuses JSON without __schema', () => {
        expect(refusalOf('{ "data": { "user": { "id": "1" } } }')).toEqual({
            refusal: 'no-schema',
        });
    });

    it.each([
        ['with no data', '{ "errors": [{ "message": "Introspection is off" }] }'],
        ['with data null', '{ "data": null, "errors": [{ "message": "Introspection is off" }] }'],
    ])('refuses JSON that only holds errors %s, saying the first', (_name, text) => {
        expect(refusalOf(text)).toEqual({ refusal: 'no-schema', detail: 'Introspection is off' });
    });

    it.each([
        ['errors that are no list', '{ "errors": "off" }'],
        ['an error without a message', '{ "errors": [{ "code": 1 }] }'],
        ['an error whose message is no text', '{ "errors": [{ "message": 3 }] }'],
    ])('refuses JSON with %s, without a detail it cannot read', (_name, text) => {
        expect(refusalOf(text)).toEqual({ refusal: 'no-schema' });
    });

    it('refuses an introspection it cannot build, with the message of the failure', () => {
        const { refusal, detail } = refusalOf('{ "__schema": {} }');

        expect(refusal).toBe('invalid');
        expect(detail).not.toBe('');
        expect(detail).toBeDefined();
    });
});

describe('a text with nothing in it', () => {
    it.each(['', '   ', '\r\n\t \n'])('is refused as empty: %j', (text) => {
        expect(refusalOf(text)).toEqual({ refusal: 'empty' });
    });
});
