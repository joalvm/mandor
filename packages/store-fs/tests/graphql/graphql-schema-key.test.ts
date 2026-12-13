import { describe, expect, it } from 'vitest';

import { graphqlSchemaKey } from '../../src/graphql/graphql-schema-key.js';

describe('naming the schema kept for a server', () => {
    it('is a sha-256 in lowercase hex, which a file name can hold', () => {
        expect(graphqlSchemaKey('http://a.test/graphql', 'local')).toMatch(/^[0-9a-f]{64}$/);
    });

    it('is the same for the same url in the same environment', () => {
        expect(graphqlSchemaKey('http://a.test/graphql', 'local')).toBe(
            graphqlSchemaKey('http://a.test/graphql', 'local'),
        );
    });

    it('tells one environment from another, and from none', () => {
        const keys = [
            graphqlSchemaKey('http://a.test/graphql', 'local'),
            graphqlSchemaKey('http://a.test/graphql', 'staging'),
            graphqlSchemaKey('http://a.test/graphql', null),
        ];

        expect(new Set(keys).size).toBe(3);
    });

    it('tells one url from another', () => {
        expect(graphqlSchemaKey('http://a.test/graphql', null)).not.toBe(
            graphqlSchemaKey('http://b.test/graphql', null),
        );
    });

    it('does not let the url and the environment run into each other', () => {
        expect(graphqlSchemaKey('http://a.test/graphql\nlocal', null)).not.toBe(
            graphqlSchemaKey('http://a.test/graphql', 'local'),
        );
    });
});
