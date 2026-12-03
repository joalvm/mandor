import { describe, expect, it } from 'vitest';

import { createRequestItem } from '@mandor/schema';

import {
    requestTemplates,
    resolvedBody,
    resolvedPairs,
} from '../../src/request/request-templates.js';

function withBody(type: 'json' | 'text', content: string) {
    return { ...createRequestItem({ name: 'login' }), body: { type, content } };
}

describe('the texts of a request that take variables', () => {
    it('sends a json body as the JSON its comments and trailing commas meant', () => {
        const draft = '{\n  "user": "{{user}}", // who\n  // "debug": true\n}';

        expect(JSON.parse(requestTemplates(withBody('json', draft))['body'] ?? '')).toEqual({
            user: '{{user}}',
        });
    });

    it('sends a text body exactly as it reads', () => {
        const draft = '{ // not json\n';

        expect(requestTemplates(withBody('text', draft))['body']).toBe(draft);
    });
});

describe('the resolved texts of a request', () => {
    const row = { key: 'a', value: 'b', enabled: true };

    /** Every template of a request is resolved in one pass: a text that is not there was never written. */
    it('reads as empty the text of a template nobody wrote, wherever it belongs', () => {
        expect(resolvedPairs('header', [row], {})).toEqual([['', '']]);
        expect(resolvedBody({ type: 'xml', content: '<a/>' }, {})).toEqual({
            type: 'xml',
            content: '',
        });
        expect(resolvedBody({ type: 'form', fields: [{ ...row, kind: 'text' }] }, {})).toEqual({
            type: 'form',
            fields: [{ key: '', value: '', kind: 'text' }],
        });
        expect(resolvedBody({ type: 'graphql', query: '{ a }', variables: '{}' }, {})).toEqual({
            type: 'graphql',
            query: '{ a }',
            variables: '',
        });
    });
});
