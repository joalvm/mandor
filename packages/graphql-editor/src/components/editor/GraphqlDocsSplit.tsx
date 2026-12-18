import { useMessages } from '@mandor/i18n';
import { useSplit } from '@mandor/shell';
import { SplitPane, useEditorRailSide } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

/** The documentation opens on a third of the width, before the editors, as in GraphiQL. */
const DOCS_SPLIT = 35;

/**
 * Stacked over the editors, in a panel too narrow to stand beside them, it gets almost half the
 * height: less leaves a title and a search box with no room for what the schema says.
 */
const DOCS_SPLIT_STACKED = 45;

/**
 * The editors and, beside them, the documentation of the schema, on the edge opposite to the rail
 * of buttons. Folded, the editors take the whole width and stay where they were in the tree, so
 * they are not drawn anew; so does the documentation when the rail changes sides.
 */
export function GraphqlDocsSplit({ children }: PropsWithChildren) {
    const labels = useMessages('graphql');
    const { docs } = useGraphqlEditor();
    const [split, setSplit] = useSplit('graphql-docs', DOCS_SPLIT);
    const { farEdge } = useEditorRailSide();

    return (
        <SplitPane
            className="h-full min-h-0 min-w-0 flex-1"
            collapsed={!docs.open}
            direction="fit"
            initial={DOCS_SPLIT}
            label={labels('docsSplit')}
            lead={farEdge}
            minUnder={DOCS_SPLIT_STACKED}
            onValueChange={setSplit}
            value={split}
        >
            {children}
        </SplitPane>
    );
}
