import { useMessages } from '@mandor/i18n';
import { useSplit } from '@mandor/shell';
import { SplitPane } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

/** The documentation opens on a third of the width, before the editors, as in GraphiQL. */
const DOCS_SPLIT = 35;

/**
 * The editors and, beside them, the documentation of the schema. Folded, the editors take the
 * width left by the edge the documentation folds into, and stay where they were in the tree, so
 * they are not drawn anew.
 */
export function GraphqlDocsSplit({ children }: PropsWithChildren) {
    const labels = useMessages('graphql');
    const { docs } = useGraphqlEditor();
    const [split, setSplit] = useSplit('graphql-docs', DOCS_SPLIT);

    return (
        <SplitPane
            className="h-full min-h-0 min-w-0 flex-1"
            collapsed={!docs.open}
            direction="fit"
            initial={DOCS_SPLIT}
            label={labels('docsSplit')}
            onValueChange={setSplit}
            value={split}
        >
            {children}
        </SplitPane>
    );
}
