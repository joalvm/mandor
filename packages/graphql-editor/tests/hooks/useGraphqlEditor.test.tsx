import { renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { describe, expect, it } from 'vitest';

import { GraphqlEditorContext, type GraphqlEditorValue } from '../../src/graphql-editor-context.js';
import { useGraphqlEditor } from '../../src/hooks/useGraphqlEditor.js';
import { graphqlSchemaViewOf } from '../../src/lib/graphql-schema-view.js';
import { NO_FACTS } from '../support/draw-graphql-editor.js';

const EDITOR: GraphqlEditorValue = {
    block: { query: '', variables: '' },
    docs: {
        jump: () => undefined,
        open: false,
        showField: () => undefined,
        showType: () => undefined,
        stack: [],
        toggle: () => undefined,
    },
    modelKey: 'r1',
    parsed: { fragments: [], ok: true, operations: [] },
    refresh: () => undefined,
    view: graphqlSchemaViewOf(NO_FACTS),
    onChange: () => undefined,
};

describe('the editor a part is written in', () => {
    it('is the one around it', () => {
        function Around({ children }: PropsWithChildren) {
            return (
                <GraphqlEditorContext.Provider value={EDITOR}>
                    {children}
                </GraphqlEditorContext.Provider>
            );
        }

        expect(renderHook(useGraphqlEditor, { wrapper: Around }).result.current).toBe(EDITOR);
    });

    /** A part outside the editor would draw a block nobody holds: it is a mistake of the tree. */
    it('throws for a part drawn outside any editor', () => {
        expect(() => renderHook(useGraphqlEditor)).toThrow(/outside GraphqlEditor/);
    });
});
