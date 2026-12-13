import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { CREATE_PARENT, SENDABLE_FIELDS, UPDATE_TARGET } from '../../../src/mcp/request-fields.js';

describe('the fields every request takes from an agent', () => {
    /** A field that is absent stays absent: an update keeps what the request has. */
    it('takes none of them, so an update names only what it changes', () => {
        expect(z.object(SENDABLE_FIELDS).parse({})).toStrictEqual({});
    });

    it('takes the address, the closing and the tags of a request of any kind', () => {
        const sent = {
            url: '{{baseUrl}}/orders',
            headers: [{ key: 'X-Trace', value: '1' }],
            description: 'List the orders.',
            tags: ['smoke'],
        };

        expect(z.object(SENDABLE_FIELDS).parse(sent)).toEqual({
            ...sent,
            headers: [{ key: 'X-Trace', value: '1', enabled: true }],
        });
    });

    it('leaves out the method and the body: each kind of request says its own', () => {
        expect(Object.keys(SENDABLE_FIELDS)).not.toContain('method');
        expect(Object.keys(SENDABLE_FIELDS)).not.toContain('body');
    });

    it('asks a create for the folder it goes in and an update for the hash it read', () => {
        expect(() => CREATE_PARENT.parse(undefined)).toThrow();
        expect(Object.keys(UPDATE_TARGET)).toEqual(['id', 'expectedHash']);
    });
});
