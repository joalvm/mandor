import { describe, expect, it } from 'vitest';

import { isLiveStream } from '../../../src/cli/live-stream.js';

const TERMINAL = { isTTY: true };

describe('whether a line may be redrawn in place', () => {
    it('may on a terminal a person watches', () => {
        expect(isLiveStream(TERMINAL, {})).toBe(true);
        expect(isLiveStream(TERMINAL, { TERM: 'xterm-256color', CI: '' })).toBe(true);
    });

    /** In a log, a line redrawn every tick is a thousand lines. */
    it.each([
        { what: 'a pipe', stream: {}, env: {} },
        { what: 'a stream that says it is no terminal', stream: { isTTY: false }, env: {} },
        { what: 'a CI job', stream: TERMINAL, env: { CI: 'true' } },
        { what: 'a terminal that cannot move its cursor', stream: TERMINAL, env: { TERM: 'dumb' } },
    ])('may not on $what', ({ stream, env }) => {
        expect(isLiveStream(stream, env)).toBe(false);
    });
});
