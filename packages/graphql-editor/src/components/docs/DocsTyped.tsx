import type { PropsWithChildren } from 'react';

import { TypeLink } from './TypeLink.js';

type DocsTypedProps = PropsWithChildren<{
    /** The type as GraphQL writes it after the colon, `[Episode!]!`. */
    typeLabel: string;
}>;

/** A name and its type the way GraphQL writes them, `hero: Character`: the type opens its page. */
export function DocsTyped({ children, typeLabel }: DocsTypedProps) {
    return (
        <span
            className="inline-flex min-w-0 flex-wrap items-baseline font-mono text-xs"
            data-part="docs-typed"
        >
            {children}
            <span className="me-1 text-text-secondary">:</span>
            <TypeLink label={typeLabel} />
        </span>
    );
}
