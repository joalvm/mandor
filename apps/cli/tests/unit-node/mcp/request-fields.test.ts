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

    /** The agent hears of a typo in an auth instead of sending one it did not mean. */
    it('refuses an auth with a key no scheme lists, and an inherit that says more', () => {
        const fields = z.object(SENDABLE_FIELDS);

        expect(
            fields.safeParse({ auth: { type: 'bearer', token: 't', prefx: 'Token' } }).success,
        ).toBe(false);
        expect(
            fields.safeParse({ auth: { inherit: true, type: 'bearer', token: 't' } }).success,
        ).toBe(false);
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
