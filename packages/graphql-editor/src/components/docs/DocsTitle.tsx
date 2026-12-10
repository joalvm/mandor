import type { PropsWithChildren } from 'react';

type DocsTitleProps = PropsWithChildren<{
    /** What is on the page: a type of some kind, or a field. */
    kind: string;
}>;

/** The head of a page: what it is, small, over the name it is about. */
export function DocsTitle({ children, kind }: DocsTitleProps) {
    return (
        <h2 className="flex min-w-0 flex-col gap-gap-tight" data-part="docs-title">
            <span className="text-2xs font-medium tracking-wide text-text-secondary uppercase">
                {kind}
            </span>
            <span className="flex min-w-0 flex-wrap items-baseline font-mono text-md font-semibold">
                {children}
            </span>
        </h2>
    );
}
