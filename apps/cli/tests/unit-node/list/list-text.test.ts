import { describe, expect, it } from 'vitest';

import { listText } from '../../../src/list/list-text.js';
import { captured } from '../support/test-io.js';

describe('the listing as text', () => {
    it('is a tree drawn with guides: origins, their workspaces and what each one holds, with ids', () => {
        const out = captured();
        const text = listText(
            [
                {
                    origin: 'Local',
                    workspaces: [
                        {
                            id: 'payments',
                            name: 'Payments',
                            app: 'request',
                            collections: [
                                {
                                    id: 'payments/orders',
                                    name: 'Orders',
                                    kind: 'collection',
                                    children: [
                                        {
                                            id: 'payments/orders/create',
                                            name: 'Create',
                                            kind: 'item',
                                            mark: 'POST',
                                            tags: ['smoke', 'orders'],
                                        },
                                        {
                                            id: 'payments/orders/list',
                                            name: 'List',
                                            kind: 'item',
                                            mark: 'GET',
                                        },
                                    ],
                                },
                            ],
                        },
                        { id: 'chat', name: 'Chat', app: 'realtime', collections: [] },
                    ],
                },
            ],
            out,
        );

        expect(text).toBe(
            'Local\n' +
                '├─ Payments (Request)  payments\n' +
                '│  └─ Orders  payments/orders\n' +
                '│     ├─ POST Create  payments/orders/create  #smoke #orders\n' +
                '│     └─ GET  List  payments/orders/list\n' +
                '└─ Chat (Realtime)  chat\n',
        );
        expect(out.tones).toEqual(
            expect.arrayContaining([
                ['bold', 'Local'],
                ['bold', 'Payments'],
                ['dim', '(Request)'],
                ['dim', '│     ├─ '],
                ['bold', 'GET '],
                ['dim', 'payments/orders/create'],
                ['dim', '#smoke #orders'],
            ]),
        );
    });

    it('says so when there is no workspace', () => {
        expect(listText([], captured())).toBe('No workspace yet.\n');
    });
});
