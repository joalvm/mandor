import { describe, expect, it } from 'vitest';

import { at, declares, row } from './support/loss-path.js';

describe('at', () => {
    it('takes [] for any entry of a list, by index, by name or added', () => {
        const row = at('collections[].items[].auth.prefix');

        expect(row.test('collections[0:Tienda].items[3:crear].auth.prefix')).toBe(true);
        expect(row.test('collections[0].items[+crear].auth.prefix')).toBe(true);
    });

    it('takes [+] for an entry the other side added, and nothing else', () => {
        const row = at('items[].body.headers[+]');

        expect(row.test('items[0:crear].body.headers[+X-Tienda]')).toBe(true);
        expect(row.test('items[0:crear].body.headers[2:X-Tienda]')).toBe(false);
        expect(row.test('items[0:crear].body.headers[+1]')).toBe(true);
    });

    it('takes … for the folders between, at any depth, and none', () => {
        const row = at('collections[].…items[].tags');

        expect(row.test('collections[0].items[1].tags')).toBe(true);
        expect(row.test('collections[0].folders[1:Pedidos].items[1:x].tags')).toBe(true);
        expect(row.test('collections[0].folders[1].folders[0].folders[2].items[1].tags')).toBe(
            true,
        );
    });

    it('reads every other character as itself, a dot included', () => {
        const row = at('docs[].title');

        expect(row.test('docs[0].title')).toBe(true);
        expect(row.test('docs[0]xtitle')).toBe(false);
    });

    it('anchors both ends: a longer or a shorter path is another family', () => {
        const row = at('collections[].settings.headers');

        expect(row.test('collections[0].settings.headers')).toBe(true);
        expect(row.test('collections[0].settings.headers[1]')).toBe(false);
        expect(row.test('x.collections[0].settings.headers')).toBe(false);
    });

    it('does not reach across a bracket: one [] is one entry', () => {
        expect(at('items[].tags').test('items[0].items[1].tags')).toBe(false);
    });
});

describe('declares', () => {
    const change = {
        path: 'connections[2:Avisos]',
        was: { transport: 'socketio' },
        now: undefined,
    };

    it('takes a difference at the place of the row when the row asks nothing more', () => {
        expect(declares(row('connections[]', { note: 'noSocketio' }), change)).toBe(true);
        expect(declares(row('collections[]', { note: 'noSocketio' }), change)).toBe(false);
    });

    it('takes it only when the row is about that difference, when it says which', () => {
        const isSocketio = row('connections[]', { note: 'noSocketio' }, () => true);
        const isGraphql = row('connections[]', { note: 'noGraphqlSockets' }, () => false);

        expect(declares(isSocketio, change)).toBe(true);
        expect(declares(isGraphql, change)).toBe(false);
    });
});
