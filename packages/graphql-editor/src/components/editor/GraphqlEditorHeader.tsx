import type { PropsWithChildren } from 'react';

/** The line above the editors: the choice of operation at the start, the schema at the end. */
export function GraphqlEditorHeader({ children }: PropsWithChildren) {
    return (
        <div
            className="flex min-w-0 items-center justify-between gap-gap-control"
            data-part="graphql-editor-header"
        >
            {children}
        </div>
    );
}
