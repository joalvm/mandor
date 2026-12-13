import { Badge } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

import { DocsHeading } from './DocsHeading.js';

type DocsEntryListProps = PropsWithChildren<{
    /** How many entries it lists: an empty section is not drawn. */
    count: number;
    title: string;
}>;

/** One list of a page of the documentation under its title and how many it holds. */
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
            <ul className="m-0 flex list-none flex-col gap-gap-control p-0">{children}</ul>
        </section>
    );
}
