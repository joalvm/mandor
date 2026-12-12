import { useMessages } from '@mandor/i18n';
import { IconButton, SettingRow } from '@mandor/ui';
import { useState } from 'react';

import {
    graphqlSchemaViewOf,
    type GraphqlSchemaAsk,
    type GraphqlSchemaState,
    type GraphqlSchemaView,
} from '../../lib/graphql-schema-view.js';
import { SavedSchemaActions } from './SavedSchemaActions.js';
import { SchemaSourceMenu } from './SchemaSourceMenu.js';
import { SchemaSourceRename } from './SchemaSourceRename.js';
import { SchemaSourceStatus } from './SchemaSourceStatus.js';

type SchemaSourcePickerProps = {
    ask: GraphqlSchemaAsk;
    /** The schema of the workspace the request reads; `undefined`: it asks its server. */
    schemaId: string | undefined;
    workspaceId: string;
    /** Sets where the request reads its schema from: an id of the workspace, or its server. */
    onChoose: (schemaId: string | undefined) => void;
};

/**
 * What a chosen schema is called before its name is known: a read in flight names nothing yet,
 * and one that came back empty names what is gone.
 */
const UNNAMED: Readonly<Record<GraphqlSchemaState, 'source' | 'sourceMissing'>> = {
    failed: 'sourceMissing',
    loading: 'source',
    none: 'sourceMissing',
    ready: 'sourceMissing',
};

/**
 * Where a GraphQL request reads the types of its server: by default it asks the server itself,
 * the way GraphiQL does; a schema kept in the workspace serves a server that does not answer the
 * introspection. The menu lists the schemas of the workspace when it opens and imports one from
 * a file; the one chosen is replaced from a file, renamed or deleted beside it.
 */
export function SchemaSourcePicker({
    ask,
    onChoose,
    schemaId,
    workspaceId,
}: SchemaSourcePickerProps) {
    const labels = useMessages('graphql');
    const view = graphqlSchemaViewOf(ask.facts);
    const [renaming, setRenaming] = useState(false);
    const name = view.name ?? labels(UNNAMED[view.state]);
    const chosen = { name, schemaId, workspaceId };

    return (
        <SettingRow help={labels('sourceHelp')} label={labels('source')}>
            <div className="flex w-full min-w-0 flex-col gap-gap-tight" data-part="schema-source">
                <div
                    className="flex min-w-0 items-center justify-end"
                    data-part="schema-source-name"
                >
                    <SchemaSourceRename
                        chosen={renaming ? chosen : null}
                        onDone={() => {
                            setRenaming(false);
                        }}
                    />
                    <SchemaSourceMenu chosen={renaming ? null : chosen} onChoose={onChoose} />
                </div>
                <div
                    className="flex min-w-0 flex-wrap items-center justify-end gap-gap-control"
                    data-part="schema-source-bar"
                >
                    <SchemaSourceStatus onChoose={onChoose} view={view} />
                    <SavedSchemaActions
                        chosen={renaming || view.name === null ? null : chosen}
                        onChoose={onChoose}
                        onRename={() => {
                            setRenaming(true);
                        }}
                    />
                    <IntrospectionAsk ask={ask} view={view} />
                </div>
            </div>
        </SettingRow>
    );
}

/**
 * The glyph that asks the server for its schema, the same one the docs carry; a saved schema asks
 * nobody. It names itself by what it does: fetch while there is nothing yet, refresh after.
 */
function IntrospectionAsk({ ask, view }: { ask: GraphqlSchemaAsk; view: GraphqlSchemaView }) {
    const labels = useMessages('graphql');

    if (view.source === 'saved') {
        return null;
    }

    return (
        <IconButton
            disabled={view.state === 'loading'}
            disabledReason={labels('schemaFetching')}
            icon="refresh"
            label={view.schema === null ? labels('schemaFetch') : labels('schemaRefresh')}
            onClick={ask.refresh}
            size="sm"
        />
    );
}
