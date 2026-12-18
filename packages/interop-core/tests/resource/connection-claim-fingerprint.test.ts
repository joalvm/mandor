import { describe, expect, it } from 'vitest';

import { fingerprintOf } from '../../src/plan/fingerprint-of.js';
import { connectionClaimFingerprint } from '../../src/resource/connection-claim-fingerprint.js';

const PARTS = {
    name: 'Chat',
    url: 'wss://chat.example/v1',
    transport: 'websocket',
    headers: [{ key: 'X-Token', value: '{{token}}', enabled: true }],
};

describe('connectionClaimFingerprint', () => {
    it('hashes the name, the address, the transport and the headers', () => {
        expect(connectionClaimFingerprint(PARTS)).toBe(fingerprintOf(PARTS));
    });

    it('leaves out every other part a connection carries', () => {
        const more = { ...PARTS, params: [{ key: 'sala', value: '1' }], description: 'Notas.' };

        expect(connectionClaimFingerprint(more)).toBe(connectionClaimFingerprint(PARTS));
    });

    it('tells apart two connections that differ in one of the four', () => {
        expect(connectionClaimFingerprint({ ...PARTS, headers: [] })).not.toBe(
            connectionClaimFingerprint(PARTS),
        );
    });
});
