import { useLanguage, useMessages } from '@mandor/i18n';
import { Button, cn } from '@mandor/ui';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { formatSchemaTime } from '../../lib/format-schema-time.js';
import type { GraphqlSchemaState } from '../../lib/graphql-schema-view.js';

/**
 * What the editor knows of the schema it checks against, and the one way to ask for it again.
 * The schema is asked for when the person says so: a request that fires on its own at every edit
 * of the url would reach servers nobody chose to reach.
 */
export function GraphqlSchemaStatus() {
    const errors = useMessages('errors');
    const labels = useMessages('graphql');
    const language = useLanguage();
    const { refresh, view } = useGraphqlEditor();
    const { error, fetchedAt, state } = view;
    const kept = fetchedAt === null ? null : formatSchemaTime(fetchedAt, language);
    const said: Readonly<Record<GraphqlSchemaState, string | null>> = {
        failed: error === null ? null : errors(error),
        loading: labels('schemaFetching'),
        none: labels('schemaNone'),
        ready: kept === null ? null : labels('schemaOf', { time: kept }),
    };

    return (
        <div
            className="flex min-w-0 items-center gap-gap-control"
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
            <Button loading={state === 'loading'} onClick={refresh} size="sm" variant="ghost">
                {view.schema === null ? labels('schemaFetch') : labels('schemaRefresh')}
            </Button>
        </div>
    );
}
