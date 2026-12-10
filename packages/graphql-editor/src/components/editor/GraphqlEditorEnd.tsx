import type { PropsWithChildren } from 'react';

/**
 * The end of the line above the editors: the schema and the way to its documentation, held
 * together at the end whether or not the choice of operation stands at the start.
 */
export function GraphqlEditorEnd({ children }: PropsWithChildren) {
    return (
        <div className="ms-auto flex items-center gap-gap-control" data-part="graphql-editor-end">
            {children}
        </div>
    );
}
