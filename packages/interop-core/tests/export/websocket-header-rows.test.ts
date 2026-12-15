import { describe, expect, it } from 'vitest';

import { describedRowsOf } from '../../src/export/named-rows-of.js';
import { websocketHeaderRows } from '../../src/export/websocket-header-rows.js';

function line(key: string, value: string, enabled = true) {
    return { key, value, enabled };
}

describe('websocketHeaderRows', () => {
    it('lists the headers that are sent as they are', () => {
        expect(websocketHeaderRows({ headers: [line('duration', '5')] })).toEqual([
            { name: 'duration', value: '5' },
        ]);
    });

    it('sends the subprotocols in the one header the handshake has for them', () => {
        const rows = websocketHeaderRows({
            headers: [line('a', 'b')],
            websocket: { subprotocols: ['chat', 'superchat'] },
        });

        expect(rows).toEqual([
            { name: 'a', value: 'b' },
            { name: 'Sec-WebSocket-Protocol', value: 'chat, superchat' },
        ]);
    });

    it('offers no header when the connection offers no subprotocol', () => {
        expect(websocketHeaderRows({ headers: [], websocket: { subprotocols: [] } })).toEqual([]);
    });

    it('keeps the headers in their order, the ones switched off marked where they are', () => {
        const rows = websocketHeaderRows({
            headers: [line('x', '1', false), line('a', 'b'), line('c', 'd', false)],
            websocket: { subprotocols: ['chat'] },
        });

        expect(rows).toEqual([
            { name: 'x', value: '1', disabled: true },
            { name: 'a', value: 'b' },
            { name: 'c', value: 'd', disabled: true },
            { name: 'Sec-WebSocket-Protocol', value: 'chat' },
        ]);
    });

    it('writes each row the way the format asks', () => {
        const rows = websocketHeaderRows(
            { headers: [{ ...line('a', 'b'), description: 'Qué es' }] },
            describedRowsOf,
        );

        expect(rows).toEqual([{ name: 'a', value: 'b', description: 'Qué es' }]);
    });
});
