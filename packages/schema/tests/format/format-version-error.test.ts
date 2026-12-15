import { describe, expect, it } from 'vitest';

import { BUNDLE_FORMAT, FormatVersionError, REPO_FORMAT } from '../../src/index.js';

describe('FormatVersionError', () => {
    it('carries the found and supported versions, and what was versioned', () => {
        const error = new FormatVersionError(99, REPO_FORMAT, 'repo');

        expect(error).toBeInstanceOf(Error);
        expect(error.name).toBe('FormatVersionError');
        expect(error.found).toBe(99);
        expect(error.supported).toBe(REPO_FORMAT);
        expect(error.file).toBe('repo');
    });

    it('names a workspace file as one, and says what this version reads', () => {
        const error = new FormatVersionError(BUNDLE_FORMAT + 1, BUNDLE_FORMAT, 'workspace-file');

        expect(error.message).toBe(
            `Workspace file format ${String(BUNDLE_FORMAT + 1)} is newer than this version reads (${String(BUNDLE_FORMAT)})`,
        );
    });

    it('names the repo file as the repo, with the same words', () => {
        expect(new FormatVersionError(9, 2, 'repo').message).toBe(
            'Repo format 9 is newer than this version reads (2)',
        );
    });
});
