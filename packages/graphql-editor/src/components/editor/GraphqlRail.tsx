import { prettyQuery } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import { EditorRail, EditorRailButton } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { withGraphqlQuery } from '../../lib/with-graphql-query.js';

/**
 * The buttons beside the query: what its owner writes inside goes first, the way the send of an
 * operation of Realtime does, and then the one tool every operation has, which lays the query out
 * the way GraphiQL's prettify does. A query that does not parse is left alone, since the editor
 * already marks where it breaks.
 */
export function GraphqlRail({ children }: PropsWithChildren) {
    const labels = useMessages('graphql');
    const editorWords = useMessages('editor');
    const { block, onChange } = useGraphqlEditor();

    return (
        <EditorRail label={editorWords('rail')}>
            {children}
            <EditorRailButton
                icon="format"
                label={labels('beautify')}
                onClick={() => {
                    const pretty = prettyQuery(block.query);

                    if (pretty !== null && pretty !== block.query) {
                        onChange(withGraphqlQuery(block, pretty));
                    }
                }}
            />
        </EditorRail>
    );
}
