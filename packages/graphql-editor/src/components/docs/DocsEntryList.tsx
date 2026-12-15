import { Badge } from '@mandor/ui';
import { Children, type PropsWithChildren, useRef } from 'react';

import { useEntryWindow } from '../../hooks/useEntryWindow.js';
import { entryKeyOf } from '../../lib/entry-key.js';
import { DocsHeading } from './DocsHeading.js';

type DocsEntryListProps = PropsWithChildren<{
    /** How many entries it lists: an empty section is not drawn. */
    count: number;
    title: string;
}>;

/**
 * One list of a page of the documentation under its title and how many it holds. Each child is
 * one entry, keyed by what it lists; only the ones in view of the page are drawn, so the type of
 * a large server costs what one of a few fields does.
 */
export function DocsEntryList({ children, count, title }: DocsEntryListProps) {
    if (count === 0) {
        return null;
    }

    return (
        <section
            aria-label={title}
            className="flex flex-col gap-gap-control"
            data-part="docs-entry-list"
        >
            <DocsHeading>
                {title}
                <Badge count>{count}</Badge>
            </DocsHeading>
            <DocsEntries>{children}</DocsEntries>
        </section>
    );
}

function DocsEntries({ children }: PropsWithChildren) {
    const entries = Children.toArray(children);
    const viewport = useRef<HTMLDivElement>(null);
    const view = useEntryWindow(entries.map(entryKeyOf), viewport);

    return (
        // Each entry carries the gap after it, so its measure counts it; the last one's is undone.
        <div
            className="-mb-gap-control"
            data-part="docs-entries-viewport"
            data-total-size={`${String(view.total)}px`}
            ref={viewport}
        >
            <ul
                className="m-0 list-none p-0"
                data-offset={`${String(view.offset)}px`}
                data-part="docs-entries-window"
            >
                {view.drawn.map(({ index, key }) => (
                    <li
                        className="flex min-w-0 flex-col gap-gap-tight pb-gap-control"
                        data-index={index}
                        key={key}
                        ref={view.measure}
                    >
                        {entries[index]}
                    </li>
                ))}
            </ul>
        </div>
    );
}
