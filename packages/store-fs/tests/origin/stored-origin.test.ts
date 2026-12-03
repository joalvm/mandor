import { describe, expect, it } from 'vitest';

import { toOrigin } from '../../src/origin/stored-origin.js';

describe('the origin a window may see', () => {
    /** The root names a directory of this machine: it never crosses to a window. */
    it('leaves out the directory a remote origin lives in', () => {
        const stored = {
            id: 'team',
            name: 'Team',
            kind: 'remote' as const,
            url: 'https://github.com/team/api.git',
            root: 'C:/Mandor/request/team',
        };

        expect(toOrigin(stored)).toEqual({
            id: 'team',
            name: 'Team',
            kind: 'remote',
            url: 'https://github.com/team/api.git',
        });
    });

    /** Local has no address: the record it gives carries no `url` key at all, not an empty one. */
    it('gives local without an address', () => {
        const stored = {
            id: 'local',
            name: 'Local',
            kind: 'local' as const,
            root: 'C:/Mandor/request/local',
        };

        expect(toOrigin(stored)).toStrictEqual({ id: 'local', name: 'Local', kind: 'local' });
    });
});
