import { useLanguage, useMessages } from '@mandor/i18n';
import { cn, IconButton } from '@mandor/ui';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { formatSchemaTime } from '../../lib/format-schema-time.js';
import type { GraphqlSchemaState } from '../../lib/graphql-schema-view.js';

/**
 * What the editor knows of the schema it reads, at the foot of the documentation: when it came,
 * or which schema of the workspace it is, and the way to ask the server for it again. A schema of
 * the workspace asks nobody: it is managed where the request chooses its schema.
 */
export function GraphqlSchemaStatus() {
    const errors = useMessages('errors');
    const labels = useMessages('graphql');
    const language = useLanguage();
    const { view } = useGraphqlEditor();
    const { error, fetchedAt, name, state } = view;
    const kept = fetchedAt === null ? null : formatSchemaTime(fetchedAt, language);
    const ready = kept === null ? null : labels('schemaOf', { time: kept });
    const said: Readonly<Record<GraphqlSchemaState, string | null>> = {
        failed: error === null ? null : errors(error),
        loading: labels('schemaFetching'),
        none: labels('schemaNone'),
        ready: name === null ? ready : labels('schemaSaved', { name }),
    };

    return (
        <div
            className="flex min-w-0 flex-1 items-center justify-between gap-gap-control"
            data-part="graphql-schema-status"
            data-state={state}
        >
            <span
                className={cn(
                    'truncate text-xs text-text-secondary',
                    state === 'failed' && 'text-text-error',
                )}
            >
                {said[state]}
            </span>
            <SchemaRefreshButton />
        </div>
    );
}

/** Asks the server again; a schema of the workspace asks nobody. */
function SchemaRefreshButton() {
    const labels = useMessages('graphql');
    const { refresh, view } = useGraphqlEditor();

    if (view.source === 'saved') {
        return null;
    }

    return (
        <IconButton
            disabled={view.state === 'loading'}
            disabledReason={labels('schemaFetching')}
            icon="refresh"
            label={labels('schemaRefresh')}
            onClick={refresh}
            size="sm"
        />
    );
}
