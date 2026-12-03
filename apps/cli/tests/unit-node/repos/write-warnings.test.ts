import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { writeWarnings } from '../../../src/repos/write-warnings.js';
import { captured } from '../support/test-io.js';

const ROOT = join('repos', 'local');

describe('telling what a repo could not read', () => {
    it('writes one line per file, by the origin and its place in the repo', () => {
        const err = captured();

        writeWarnings(err, { origin: 'Local', id: 'local', root: ROOT, commits: true }, [
            { path: join(ROOT, 'globals.yaml'), message: 'not yaml' },
            { path: join(ROOT, 'workspaces', 'w', 'workspace.yaml'), message: 'no name' },
        ]);

        expect(err.text()).toBe(
            `warning: Local: globals.yaml: not yaml\n` +
                `warning: Local: ${join('workspaces', 'w', 'workspace.yaml')}: no name\n`,
        );
    });

    it('writes nothing when everything was read', () => {
        const err = captured();

        writeWarnings(err, { origin: 'Local', id: 'local', root: ROOT, commits: true }, []);

        expect(err.text()).toBe('');
    });
});
