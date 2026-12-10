import type { PropsWithChildren } from 'react';

/** The name of one part of a page of the documentation, quiet over what it lists. */
export function DocsHeading({ children }: PropsWithChildren) {
    return (
        <h3
            className="flex items-center gap-gap-icon-text text-xs font-medium text-text-secondary"
            data-part="docs-heading"
        >
            {children}
        </h3>
    );
}
