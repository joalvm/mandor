import { parseCollectionItem } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { itemTextWith } from '../../src/collection/item-text-with.js';

const created = parseCollectionItem({
    kind: 'message',
    name: 'Pedido creado',
    tags: ['pagos'],
    payload: '{"id":1}',
});

describe('the text of an item with its fields written in', () => {
    it('makes a whole file out of nothing, with the keys of the kind beside the envelope', () => {
        const text = itemTextWith(null, created);

        expect(text).toContain('kind: message');
        expect(text).toContain('payload: ');
        expect(text).not.toContain('body:');
    });

    it('edits the text it is given and keeps comments and unknown keys', () => {
        const before = `# el primero\n${itemTextWith(null, created)}retries: 3\n`;
        const after = itemTextWith(before, { ...created, name: 'Pedido aceptado' });

        expect(after).toContain('# el primero');
        expect(after).toContain('retries: 3');
        expect(after).toContain('name: Pedido aceptado');
    });

    /**
     * A release before the GraphQL request kept one as a request of HTTP with a GraphQL body: its
     * first save as a GraphQL request changes only what the kind changed, and the rest stays put.
     */
    it('writes an old request with a GraphQL body as the GraphQL request it reads as', () => {
        const before = [
            '# heroe de la saga',
            'kind: request',
            'name: Heroe',
            'method: POST',
            'url: "{{api}}/graphql"',
            '# lo que pide',
            'body:',
            '  type: graphql',
            '  query: "{ hero }"',
            '  variables: ""',
            'bodySchema: "{}"',
            'retries: 3',
            '',
        ].join('\n');
        const item = parseCollectionItem({
            kind: 'graphql',
            name: 'Heroe',
            url: '{{api}}/graphql',
            graphql: { query: '{ hero }', variables: '' },
            bodySchema: '{}',
            retries: 3,
        });

        expect(itemTextWith(before, item)).toBe(
            [
                '# heroe de la saga',
                'kind: graphql',
                'name: Heroe',
                'url: "{{api}}/graphql"',
                'bodySchema: "{}"',
                'retries: 3',
                'graphql:',
                '  query: "{ hero }"',
                '  variables: ""',
                '',
            ].join('\n'),
        );
    });

    it('keeps the method and the body of a request that stays one', () => {
        const before = 'kind: request\nname: Lista\nmethod: GET\nbody:\n  type: none\n';
        const item = parseCollectionItem({ kind: 'request', name: 'Lista', method: 'GET' });

        expect(itemTextWith(before, item)).toBe(
            'kind: request\nname: Lista\nmethod: GET\nbody:\n  type: none\n',
        );
    });

    it('refuses a text that is not YAML', () => {
        expect(() => itemTextWith('kind: [\n', created)).toThrow();
    });

    it('refuses a text that is YAML and not an item', () => {
        expect(() => itemTextWith('hola: 1\n', created)).toThrow();
    });
});
