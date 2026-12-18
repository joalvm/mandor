import { describe, expect, it } from 'vitest';

import { APPS, SHARDS, groupName, jobName, jobNames, shardsOf } from '../../ci/e2e-shards.mjs';

describe('the parts each app of the end-to-end runs is split into (e2e-shards)', () => {
    it('splits every app into the same number of parts, numbered from one', () => {
        expect(shardsOf(['sync'])).toEqual([
            { app: 'sync', shard: 1 },
            { app: 'sync', shard: 2 },
        ]);
        expect(shardsOf(APPS)).toHaveLength(APPS.length * SHARDS);
        expect(shardsOf([])).toEqual([]);
    });

    it('lists the parts of one app together and in the order of the apps', () => {
        expect(shardsOf(['async', 'sync']).map((part) => part.app)).toEqual([
            'async',
            'async',
            'sync',
            'sync',
        ]);
    });

    it('names a part the way its job reports, and the group of an app on a system', () => {
        expect(jobName('async', 2, 'windows')).toBe('e2e async 2/2 (windows-latest)');
        expect(groupName('sync', 'macos')).toBe('e2e sync (macos-latest)');
        expect(jobNames('sync', 'macos')).toEqual([
            'e2e sync 1/2 (macos-latest)',
            'e2e sync 2/2 (macos-latest)',
        ]);
    });

    /** A group named like one of its parts would let a single job stand in for the whole app. */
    it('never calls a part by the name of its group', () => {
        for (const app of APPS) {
            expect(jobNames(app, 'windows')).not.toContain(groupName(app, 'windows'));
        }
    });
});
