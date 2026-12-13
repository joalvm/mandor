import { SplitHalf } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

/**
 * The side of the split the documentation stands in, before the editors as GraphiQL puts it.
 * Closed, it is not drawn at all: the editors take the one column left, without being drawn anew.
 */
export function GraphqlDocsHalf({ children }: PropsWithChildren) {
    const { docs } = useGraphqlEditor();

    if (!docs.open) {
        return null;
    }

    return <SplitHalf>{children}</SplitHalf>;
}
