import { describe, expect, it } from 'vitest';

import { importFailureWrite } from '../../src/import/lib/import-failure-write.js';

function write(paths: readonly string[], why: string) {
    return importFailureWrite({
        files: paths.map((path) => ({ path, text: '' })),
        filesLine: (names) => `Files: ${names}`,
        source: 'Import',
        title: 'Mandor does not read this file.',
        why,
    });
}

describe('an import that failed, as the console keeps it', () => {
    it('names the files without their folders and says why under them', () => {
        expect(write(['specs/a.json', 'C:\\api\\b.yaml'], 'not a document')).toEqual({
            level: 'error',
            text: 'Mandor does not read this file.',
            detail: 'Files: a.json, b.yaml\nnot a document',
            source: 'Import',
        });
    });

    it('says only why when it read no file, and nothing more when the host said nothing', () => {
        expect(write([], 'the dialog failed').detail).toBe('the dialog failed');
        expect(write([], '').detail).toBeUndefined();
    });
});
