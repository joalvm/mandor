import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LiveLine } from '../../../src/report/live-line.js';
import { captured, ERASE } from '../support/test-io.js';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the line a run redraws in place', () => {
    it('draws nothing where no person watches: a pipe or a CI log', () => {
        const out = captured();
        const line = new LiveLine(out);

        line.show('GET     Orders › List  1/2');
        vi.advanceTimersByTime(400);
        line.clear();

        expect(out.text()).toBe('');
        expect(vi.getTimerCount()).toBe(0);
    });

    /** The spinner turning is the subject: the clock is the one the test moves. */
    it('turns a spinner beside what is in flight, and erases itself when told', () => {
        const out = captured({ live: true });
        const line = new LiveLine(out);

        line.show('GET     Orders › List  1/2');
        vi.advanceTimersByTime(80);
        line.clear();
        vi.advanceTimersByTime(400);

        expect(out.text()).toBe(
            `${ERASE}⠋ GET     Orders › List  1/2` + `${ERASE}⠙ GET     Orders › List  1/2` + ERASE,
        );
        expect(out.tones).toEqual([
            ['cyan', '⠋'],
            ['cyan', '⠙'],
        ]);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('shows the next text on the same spinner, with one timer for both', () => {
        const out = captured({ live: true });
        const line = new LiveLine(out);

        line.show('first');
        line.show('second');
        vi.advanceTimersByTime(80);

        expect(out.text()).toBe(`${ERASE}⠋ first${ERASE}⠋ second${ERASE}⠙ second`);
        expect(vi.getTimerCount()).toBe(1);
        line.dispose();
        expect(vi.getTimerCount()).toBe(0);
    });

    /** A line that wraps cannot be erased in place: it is cut to what the terminal holds. */
    it('cuts what it shows to the width of the terminal', () => {
        const out = captured({ live: true, columns: () => 10 });
        const line = new LiveLine(out);

        line.show('POST Orders › Create');
        line.dispose();

        expect(out.text()).toBe(`${ERASE}⠋ POST O…${ERASE}`);
    });

    /** An accent written as its own mark belongs to its letter: the cut never leaves it behind. */
    it('never cuts a character a person reads as one', () => {
        const out = captured({ live: true, columns: () => 10 });
        const line = new LiveLine(out);

        line.show('POST ééé orders');
        line.dispose();

        expect(out.text()).toBe(`${ERASE}⠋ POST é…${ERASE}`);
    });

    /** A wide character takes two columns: counted as one, the line would wrap and stay behind. */
    it.each([
        ['GET 注文を作成する', 13, 'GET 注文…'],
        ['GET 🚀🚀🚀🚀🚀', 10, 'GET 🚀…'],
    ])('counts each wide character of "%s" as the two columns it takes', (text, columns, shown) => {
        const out = captured({ live: true, columns: () => columns });
        const line = new LiveLine(out);

        line.show(text);
        line.dispose();

        expect(out.text()).toBe(`${ERASE}⠋ ${shown}${ERASE}`);
    });

    /** A name may hold a break or a tab: the line drawn in place stays one line. */
    it('keeps the line one line when what it shows breaks', () => {
        const out = captured({ live: true });
        const line = new LiveLine(out);

        line.show('GET Orders\nList\tAll');
        line.dispose();

        expect(out.text()).toBe(`${ERASE}⠋ GET Orders List All${ERASE}`);
    });
});
