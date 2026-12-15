import { runChoiceOf } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import { useSettledValue } from '@mandor/ui';
import { useMemo } from 'react';

type GraphqlRunNameProps = {
    /** The document the send takes. */
    query: string;
    /** The operation the caret last stood in: the one the send runs. */
    operationName: string | undefined;
    /** The document the name is read of: another one is read at once, not once it settles. */
    owner: string;
};

/**
 * Which operation of the document the send runs, to read beside the button that sends it. The one
 * the caret last went into runs, as in GraphiQL, and the caret may stand in a fragment, or the
 * person may come back to the tab, so a document of several operations says which. A document of
 * one operation has nothing to choose, and one that does not parse has nothing to say: both draw
 * nothing. The document is read once, and once it stops changing: a long one parsed at every key
 * lagged the typing.
 */
export function GraphqlRunName({ operationName, owner, query }: GraphqlRunNameProps) {
    const labels = useMessages('graphql');
    const settled = useSettledValue(query, owner);
    const choice = useMemo(() => runChoiceOf(settled, operationName), [operationName, settled]);

    if (choice === null || choice.operations < 2) {
        return null;
    }

    const name = choice.name ?? labels('runsAnonymous');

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
