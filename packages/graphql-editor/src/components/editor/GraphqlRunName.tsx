import { operationsOf, runOperationName } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';

type GraphqlRunNameProps = {
    /** The document the send takes. */
    query: string;
    /** The operation the caret last stood in: the one the send runs. */
    operationName: string | undefined;
};

/**
 * Which operation of the document the send runs, to read beside the button that sends it. The one
 * the caret last went into runs, as in GraphiQL, and the caret may stand in a fragment, or the
 * person may come back to the tab, so a document of several operations says which. A document of
 * one operation has nothing to choose, and one that does not parse has nothing to say: both draw
 * nothing.
 */
export function GraphqlRunName({ operationName, query }: GraphqlRunNameProps) {
    const labels = useMessages('graphql');
    const parsed = operationsOf(query);

    if (!parsed.ok || parsed.operations.length < 2) {
        return null;
    }

    const name = runOperationName(query, operationName) ?? labels('runsAnonymous');

    return (
        <span
            aria-label={labels('runs', { name })}
            className="block max-w-45 min-w-0 truncate text-xs text-text-secondary"
            data-part="graphql-run-name"
            role="note"
        >
            {name}
        </span>
    );
}
