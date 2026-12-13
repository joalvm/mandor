import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useStartIn } from '../../src/hooks/useStartIn.js';

/** A box laid out at a height of the window: jsdom lays nothing out. */
function boxAt(top: () => number): HTMLDivElement {
    const box = document.createElement('div');

    box.getBoundingClientRect = () => DOMRect.fromRect({ y: top() });

    return box;
}

/** What the window tells of every box it is asked about: its size, at once, as it lays out. */
class TellingResizeObserver {
    constructor(private readonly told: () => void) {}

    observe(): void {
        this.told();
    }

    disconnect(): void {
        // Nothing is held.
    }
}

let page: HTMLDivElement;
let box: HTMLDivElement;
let boxTop: number;

beforeEach(() => {
    boxTop = 400;
    vi.stubGlobal('ResizeObserver', TellingResizeObserver);
    page = boxAt(() => 100);
    box = boxAt(() => boxTop);
    page.append(box);
    page.scrollTop = 50;
    document.body.append(page);
});

afterEach(() => {
    page.remove();
    vi.unstubAllGlobals();
});

describe('how far into its scroller a box starts', () => {
    it('is where it stands under the top of the scroller, wherever the scroll is', () => {
        const { result } = renderHook(() => useStartIn(page, { current: box }));

        expect(result.current).toBe(350);
    });

    it('follows what the scroller comes to hold above it', async () => {
        const { result } = renderHook(() => useStartIn(page, { current: box }));

        boxTop = 460;
        page.prepend(document.createElement('section'));

        await waitFor(() => {
            expect(result.current).toBe(410);
        });
    });

    it('measures nothing while either box is not laid out', () => {
        const { result } = renderHook(() => useStartIn(null, { current: box }));

        expect(result.current).toBe(0);
    });
});
