import { describe, expect, it } from 'vitest';

import { newestReleases } from '../../deps/upgrade-overrides.mjs';

const NOW = Date.parse('2026-12-03T12:00:00Z');

/** Release times as the registry lists them, its two bookkeeping keys included. */
const TIMES = {
    created: '2020-01-01T00:00:00Z',
    modified: '2026-12-03T00:00:00Z',
    '3.4.18': '2026-11-14T00:00:00Z',
    '3.5.0': '2026-11-22T00:00:00Z',
    '3.5.1': '2026-12-02T00:00:00Z',
    '3.6.0-beta.1': '2026-11-20T00:00:00Z',
    '4.0.0': '2026-11-25T00:00:00Z',
};

function releases(current, cooldownDays = 3) {
    return newestReleases({ current, times: TIMES, now: NOW, cooldownDays });
}

describe('where an override can move', () => {
    it('is the newest stable release of its line that waited the cooldown', () => {
        expect(releases('3.4.18').inLine).toBe('3.5.0');
    });

    it('takes a release the day the cooldown is over, and none before', () => {
        expect(releases('3.4.18', 0).inLine).toBe('3.5.1');
        expect(releases('3.4.18', 12).inLine).toBe('3.4.18');
    });

    it('reports the newest major apart, which only a person crosses', () => {
        expect(releases('3.4.18')).toEqual({ inLine: '3.5.0', newest: '4.0.0' });
    });

    it('never goes below what the override already gives', () => {
        expect(releases('3.5.1')).toEqual({ inLine: '3.5.1', newest: '4.0.0' });
        expect(releases('5.0.0')).toEqual({ inLine: '5.0.0', newest: '5.0.0' });
    });
});
