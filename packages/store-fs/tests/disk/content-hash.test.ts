import { describe, expect, it } from 'vitest';

import { contentHashOf } from '../../src/disk/content-hash.js';

describe('the hash of what a file says', () => {
    it('is the same for the same text', () => {
        expect(contentHashOf('name: Pedidos\n')).toBe(contentHashOf('name: Pedidos\n'));
    });

    /** A line ending is a byte like any other: the hash tells the file, not what it means. */
    it('changes with any byte of the text, line endings included', () => {
        const hashes = new Set(
            ['name: Pedidos\n', 'name: Pedidos', 'name: Pedidos\r\n', 'name: pedidos\n'].map(
                contentHashOf,
            ),
        );

        expect(hashes.size).toBe(4);
    });

    it('is sixteen hex characters, short enough to pass back and forth', () => {
        expect(contentHashOf('')).toMatch(/^[0-9a-f]{16}$/);
    });
});
