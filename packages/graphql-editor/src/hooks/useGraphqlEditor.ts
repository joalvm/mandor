import { useContext } from 'react';

import { GraphqlEditorContext, type GraphqlEditorValue } from '../graphql-editor-context.js';

/** The editor a part is written in; a part drawn outside `GraphqlEditor` has nothing to edit. */
export function useGraphqlEditor(): GraphqlEditorValue {
    const editor = useContext(GraphqlEditorContext);

    if (editor === null) {
        throw new Error('A part of the GraphQL editor is drawn outside GraphqlEditor');
    }

    return editor;
}
