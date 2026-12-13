import { useLanguage, useMessages } from '@mandor/i18n';
import { Button, cn } from '@mandor/ui';

import { formatSchemaTime } from '../../lib/format-schema-time.js';
import type { GraphqlSchemaView } from '../../lib/graphql-schema-view.js';

type SchemaSourceStatusProps = {
    view: GraphqlSchemaView;
    onChoose: (schemaId: string | undefined) => void;
};

/**
 * What the source said last, beside the glyphs under the menu: when the server answered, or why
 * there is no schema — an error says it whole, a time can be cut. A saved schema that is gone
 * offers the way back to the server.
 */
export function SchemaSourceStatus({ onChoose, view }: SchemaSourceStatusProps) {
    const errors = useMessages('errors');
    const labels = useMessages('graphql');
    const language = useLanguage();
    const time = view.fetchedAt === null ? null : formatSchemaTime(view.fetchedAt, language);
    const said = view.error === null ? null : errors(view.error);
    const kept = time === null ? null : labels('schemaOf', { time });
    const text = said ?? kept;

    if (text === null) {
        return null;
    }

    return (
        <div
            className="flex min-w-0 flex-wrap items-center justify-end gap-gap-control"
            data-part="schema-source-status"
        >
            <span
                className={cn(
                    'text-xs text-text-secondary',
                    said === null && 'truncate',
                    said !== null && 'text-end text-text-error',
                )}
            >
                {text}
            </span>
            <BackToServer missing={view.error === 'graphql-schema-missing'} onChoose={onChoose} />
        </div>
    );
}

/** The way back to the introspection of the server, for a request whose schema is gone. */
function BackToServer({
    missing,
    onChoose,
}: { missing: boolean } & Pick<SchemaSourceStatusProps, 'onChoose'>) {
    const labels = useMessages('graphql');

    if (!missing) {
        return null;
    }

    return (
        <Button
            onClick={() => {
                onChoose(undefined);
            }}
            size="sm"
            variant="secondary"
        >
            {labels('sourceUseIntrospection')}
        </Button>
    );
}
