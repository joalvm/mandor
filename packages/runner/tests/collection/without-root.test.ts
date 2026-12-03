import { join, sep } from 'node:path';

import { describe, expect, it } from 'vitest';

import { collectionDir } from '@mandor/store-fs';

import { withoutRoot } from '../../src/collection/without-root.js';

const ROOT = join(sep, 'home', 'ana', 'Mandor', 'request', 'local');
const PLACE = { root: ROOT, workspaceId: 'payments' };

describe('a message of the disk told from inside the work', () => {
    it('names a file of the collections by its place in them', () => {
        const file = join(collectionDir(ROOT, 'payments'), 'orders', 'list.yaml');

        expect(withoutRoot(`EACCES: open '${file}'`, PLACE)).toBe(
            `EACCES: open '${join('orders', 'list.yaml')}'`,
        );
    });

    it('names any other file of the origin from the origin down', () => {
        const file = join(ROOT, 'files', 'body.bin');

        expect(withoutRoot(`ENOENT: open '${file}'`, PLACE)).toBe(
            `ENOENT: open '${join('files', 'body.bin')}'`,
        );
    });

    it('drops the origin where it is named alone', () => {
        expect(withoutRoot(`cannot read ${ROOT}`, PLACE)).toBe('cannot read ');
    });
});
