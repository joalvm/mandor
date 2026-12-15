import { describe, expect, it } from 'vitest';

import { fileNameOf } from '../../src/snippet/file-name-of.js';

describe('the name a file goes by in a form', () => {
    it.each([
        ['/home/ana/report.pdf', 'report.pdf'],
        ['C:\\Users\\ana\\report.pdf', 'report.pdf'],
        ['report.pdf', 'report.pdf'],
        ['/home/ana/', ''],
    ])('is the last segment of %s', (path, name) => {
        expect(fileNameOf(path)).toBe(name);
    });
});
