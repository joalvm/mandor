import { type RefObject, useEffect, useState } from 'react';

/** How far into what its scroller scrolls a box stands: the same wherever the scroll is. */
function startIn(scroller: HTMLElement, box: HTMLElement): number {
    const top = box.getBoundingClientRect().top - scroller.getBoundingClientRect().top;

    return top + scroller.scrollTop;
}

/**
 * How far into its scroller a box starts, kept as what stands above it changes: a text that
 * grows once drawn, a section shown on demand. Each part the scroller holds is watched, and the
 * parts it comes to hold.
 */
export function useStartIn(
    scroller: HTMLElement | null,
    box: RefObject<HTMLElement | null>,
): number {
    const [start, setStart] = useState(0);

    useEffect(() => {
        const page = scroller;
        const own = box.current;

        if (page === null || own === null) {
            return undefined;
        }

        const sizes = new ResizeObserver(() => {
            setStart(startIn(page, own));
        });
        const parts = new MutationObserver(() => {
            watch(sizes, page);
        });

        watch(sizes, page);
        parts.observe(page, { childList: true });

        return () => {
            sizes.disconnect();
            parts.disconnect();
        };
    }, [scroller, box]);

    return start;
}

function watch(sizes: ResizeObserver, page: HTMLElement): void {
    sizes.disconnect();

    for (const part of page.children) {
        sizes.observe(part);
    }
}
