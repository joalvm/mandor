import { describe, expect, it } from 'vitest';

import { fingerprintOf } from '../../src/plan/fingerprint-of.js';
import { isUnchanged } from '../../src/plan/is-unchanged.js';
import { connectionWrittenFingerprint } from '../../src/resource/connection-written-fingerprint.js';
import type { ExistingResource } from '../../src/resource/existing-resource.js';
import type { ImportResource } from '../../src/resource/import-resource.js';

const SOURCE = { kind: 'mandor', sourceId: 'pasarela' } as const;

const FIELDS = {
    name: 'Pedidos',
    transport: 'websocket',
    url: 'wss://api.test/pedidos',
    headers: [{ key: 'X-Token', value: '{{token}}', enabled: true }],
    params: [{ key: 'sala', value: '1', enabled: true }],
    description: 'Canal de pedidos.',
};

/** The hash the mapper brings: the four things it names, and no more. */
function mapperHash(fields: Record<string, unknown>): string {
    const { name, url, transport, headers } = fields;

    return fingerprintOf({ name, url, transport, headers });
}

function connection(fields: Record<string, unknown> = FIELDS): ImportResource {
    return {
        place: 'connection',
        itemKind: null,
        route: 'pedidos',
        name: 'Pedidos',
        fields,
        origin: { ...SOURCE, fingerprint: mapperHash(fields) },
        degradations: [],
    };
}

/**
 * What the workspace holds of a connection: the claim as the import wrote it, the hash the
 * mapper reads of the file back as it was written, and what the whole file says of the parts the
 * import writes, which `file` can make differ from the claim.
 */
function held(
    resource: ImportResource = connection(),
    fields: Record<string, unknown> = resource.fields,
): ExistingResource {
    return {
        place: 'connection',
        route: resource.route,
        name: resource.name,
        origin: resource.origin,
        fingerprint: resource.origin.fingerprint,
        written: connectionWrittenFingerprint(resource.name, fields),
    };
}

/** The fields without one key: what a file or a document says when it leaves that part out. */
function without(fields: Record<string, unknown>, key: string): Record<string, unknown> {
    return Object.fromEntries(Object.entries(fields).filter(([name]) => name !== key));
}

describe('telling that a connection already holds what an import writes', () => {
    it('is unchanged when its file holds the claim and every part the import writes', () => {
        expect(isUnchanged(held(), connection())).toBe(true);
    });

    it('is unchanged for a connection of a document that names the four parts alone', () => {
        const owned = { name: 'Pedidos', url: 'wss://api.test/pedidos', transport: 'websocket' };
        const fields = { ...owned, headers: [] };

        expect(isUnchanged(held(connection(fields)), connection(fields))).toBe(true);
    });

    it.each([
        ['name', { name: 'Otro' }],
        ['address', { url: 'wss://api.test/otros' }],
        ['transport', { transport: 'socketio' }],
        ['headers', { headers: [{ key: 'X-Token', value: 'otro', enabled: true }] }],
        ['query', { params: [{ key: 'sala', value: '2', enabled: true }] }],
        ['notes', { description: 'Otro canal.' }],
        ['auth', { auth: { type: 'bearer', token: '{{token}}' } }],
        ['environment', { environmentId: 'dev' }],
    ])('changes when its file holds another %s than the one the import writes', (_part, change) => {
        const file = { ...FIELDS, ...change };

        expect(isUnchanged(held(connection(), file), connection())).toBe(false);
    });

    it('changes when its file lacks a part the import writes', () => {
        const file = without(FIELDS, 'description');

        expect(isUnchanged(held(connection(), file), connection())).toBe(false);
    });

    // The file keeps what a person wrote that the document never says: nothing says it is the
    // same, so it is written again, which leaves that part where it is.
    it('changes when its file holds a part the document does not say', () => {
        const document = without(FIELDS, 'description');

        expect(isUnchanged(held(connection(document), FIELDS), connection(document))).toBe(false);
    });

    it('changes when the document changed it since the import wrote it', () => {
        const now = connection({ ...FIELDS, description: 'Otro canal.' });

        expect(isUnchanged(held(connection()), now)).toBe(false);
    });

    it('changes when a person edited what the mapper hashes: the file drifted from the claim', () => {
        expect(isUnchanged({ ...held(), fingerprint: 'edited-by-hand' }, connection())).toBe(false);
    });

    it('changes when the claim is of another source, kind or hash, or is no claim', () => {
        const resource = connection();

        expect(isUnchanged({ ...held(), origin: { ...SOURCE, sourceId: 'otra' } }, resource)).toBe(
            false,
        );
        expect(isUnchanged({ ...held(), origin: { ...SOURCE, kind: 'har' } }, resource)).toBe(
            false,
        );
        expect(
            isUnchanged({ ...held(), origin: { ...SOURCE, fingerprint: 'old' } }, resource),
        ).toBe(false);
        expect(isUnchanged({ ...held(), origin: undefined }, resource)).toBe(false);
    });

    it('changes when the workspace could not read what the file holds', () => {
        expect(isUnchanged({ ...held(), written: undefined }, connection())).toBe(false);
    });

    it('changes when its mapper hashed nothing', () => {
        const bare: ImportResource = { ...connection(), origin: SOURCE };

        expect(isUnchanged({ ...held(), origin: SOURCE }, bare)).toBe(false);
    });
});
