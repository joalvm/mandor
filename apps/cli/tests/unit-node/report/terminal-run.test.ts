import type { CollectionRunEvent, CollectionRunStep } from '@mandor/runner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { terminalRun } from '../../../src/report/terminal-run.js';
import { terminalStep } from '../../../src/report/terminal-step.js';
import { FAILED, PASSED } from '../support/runs.js';
import { captured } from '../support/test-io.js';

const ERASE = '\r\u001B[2K';
const HEADING = { workspace: 'Payments', environment: 'Local' };

function started(step: CollectionRunStep, index: number, total: number): CollectionRunEvent {
    const { id, name, trail, method } = step;

    return { kind: 'started', id, name, trail, method, index, total };
}

/** What a terminal ignores of the end of a request: it prints the step alone. */
const UNREAD = { response: null, skippedScripts: [] };

/** Two requests, each told as it starts and as it ends. */
const EVENTS: CollectionRunEvent[] = [
    started(PASSED, 0, 2),
    { kind: 'finished', step: PASSED, ...UNREAD },
    started(FAILED, 1, 2),
    { kind: 'finished', step: FAILED, ...UNREAD },
];

function told(step: CollectionRunStep): string {
    const out = captured();

    terminalStep(step, out);

    return out.text();
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('what the terminal tells while a run goes', () => {
    it('tells the heading once, then each request as it ends, with no line redrawn in a log', () => {
        const out = captured();
        const run = terminalRun(out, HEADING);

        EVENTS.forEach(run.onEvent);
        run.dispose();

        expect(out.text()).toBe(
            `Payments  environment Local · 2 requests\n\n${told(PASSED)}${told(FAILED)}`,
        );
        expect(out.tones).toContainEqual(['bold', 'Payments']);
        expect(out.tones).toContainEqual(['dim', 'environment Local · 2 requests']);
    });

    it('draws what is in flight on a terminal, and erases it before the request is told', () => {
        const out = captured({ live: true });
        const run = terminalRun(out, HEADING);

        EVENTS.forEach(run.onEvent);
        run.dispose();

        expect(out.text()).toBe(
            'Payments  environment Local · 2 requests\n\n' +
                `${ERASE}⠋ POST    Orders › Create  1/2${ERASE}${told(PASSED)}` +
                `${ERASE}⠋ GET     Orders › List  2/2${ERASE}${told(FAILED)}`,
        );
        expect(vi.getTimerCount()).toBe(0);
    });

    it('steps aside for a warning, and says when no environment was chosen', () => {
        const out = captured({ live: true });
        const run = terminalRun(out, { workspace: 'Payments', environment: null });

        run.onEvent(started(PASSED, 0, 1));
        run.interrupt();
        out.write('warning: slow\n');
        run.dispose();

        expect(out.text()).toBe(
            'Payments  no environment · 1 request\n\n' +
                `${ERASE}⠋ POST    Orders › Create  1/1${ERASE}warning: slow\n`,
        );
    });
});
