import {
    KeyValueJson,
    KeyValueJsonFrame,
    KeyValueTable,
    keyValueLinesOf,
    requestLinesOf,
    usePairsView,
    type KeyValueColumns,
    type PairsView,
} from '@mandor/env';
import { useMessages } from '@mandor/i18n';
import { usePreferenceValue } from '@mandor/prefs';
import type { Connection, Environment, RequestLine, Variable } from '@mandor/schema';
import { originName } from '@mandor/shell';
import { useState, type ComponentType } from 'react';
import { useStore } from 'zustand';

import { connectionDefaultsStore } from '../../connection-defaults-store.js';
import { CONNECTION_PARAMS_TABLE, connectionResource } from '../../lib/connection-resource.js';
import { effectiveUrlOf } from '../../lib/effective-url.js';
import type { ConnectionWrite } from '../../lib/pending-connection-write.js';

type SettingsParamsSectionProps = {
    connection: Connection;
    environment: Environment | undefined;
    onConnectionChange: (changes: ConnectionWrite) => void;
    onVariablesChange: (variables: readonly Variable[]) => void;
    /** The workspace the connection lives in: with its id it names the resource of the params. */
    workspaceId: string;
};

type ParamsViewProps = Omit<SettingsParamsSectionProps, 'workspaceId'> & {
    onView: (view: PairsView) => void;
    resource: string;
};

/** The columns the params table opens with; the reader may take one away for a while. */
const OPENING_COLUMNS: KeyValueColumns = { description: true, value: true };

const NO_PARAMS: RequestLine[] = [];

/** The url the connection dials, composed from the url and the params, under its name. */
function EffectiveUrl({
    connection,
    environment,
}: Pick<ParamsViewProps, 'connection' | 'environment'>) {
    const messages = useMessages('connections');
    const defaults = useStore(connectionDefaultsStore, (state) => state.defaults);

    return (
        // The composed url is longer than any label: it takes the whole row width, stacked under
        // its name.
        <div
            className="flex min-w-0 flex-col gap-gap-tight border-b border-border-subtle py-3"
            data-part="effective-url"
        >
            <div className="flex min-w-0 flex-col gap-gap-tight">
                <span className="text-sm text-text-primary">{messages('effectiveUrl')}</span>
                <span className="text-xs text-text-secondary">{messages('effectiveUrlHelp')}</span>
            </div>
            <p className="min-w-0 truncate font-mono text-xs text-text-primary">
                {effectiveUrlOf(connection, environment, defaults)}
            </p>
        </div>
    );
}

/** The params as the table of rows they are, with the way to their JSON beside its other tools. */
function ParamsRows({
    connection,
    environment,
    onConnectionChange,
    onVariablesChange,
    onView,
}: ParamsViewProps) {
    const messages = useMessages('connections');
    const [columns, setColumns] = useState<KeyValueColumns>(OPENING_COLUMNS);
    const params = connection.params ?? NO_PARAMS;

    return (
        <KeyValueTable
            columns={columns}
            environment={environment}
            lines={keyValueLinesOf(params)}
            onColumnsChange={setColumns}
            onLinesChange={(lines) => {
                onConnectionChange({ params: requestLinesOf(lines, params) });
            }}
            onOpenJson={() => {
                onView('json');
            }}
            onVariablesChange={onVariablesChange}
            title={messages('sectionParams')}
            typed
        />
    );
}

/**
 * The params as the JSON object their rows say, in a box of its own with its bar beside it. The
 * rows stay the truth: the connection is written as the text can be read, and a text that cannot
 * is kept as it stands until it can.
 */
function ParamsJson({
    connection,
    environment,
    onConnectionChange,
    onVariablesChange,
    onView,
    resource,
}: ParamsViewProps) {
    const messages = useMessages('connections');

    return (
        <div
            className="h-64 min-w-0 overflow-hidden rounded-md border border-border-strong"
            data-part="connection-params-json"
        >
            <KeyValueJson
                environment={environment}
                lines={connection.params ?? NO_PARAMS}
                onClose={() => {
                    onView('rows');
                }}
                onLinesChange={(next) => {
                    onConnectionChange({ params: [...next] });
                }}
                onVariablesChange={onVariablesChange}
                resource={resource}
                table={CONNECTION_PARAMS_TABLE}
                title={messages('sectionParams')}
            >
                <KeyValueJsonFrame />
            </KeyValueJson>
        </div>
    );
}

const PARAMS_VIEWS: Readonly<Record<PairsView, ComponentType<ParamsViewProps>>> = {
    json: ParamsJson,
    rows: ParamsRows,
};

/**
 * The query the connection dials with, as the table of rows it is or as the JSON object they
 * say, under the url it composes. The url keeps owning its path and any query written inside it;
 * the params ride after what the url already carries. The bar reads resolved so a `{{token}}`
 * never has to be traced by hand, and a variable a value names goes to the environment the
 * connection already resolves against — the same one the bar reads. Which view is on screen is
 * the reader's to say and the window's to remember with the connection, and the setting
 * `editor.paramsView` only says where each one starts.
 */
export function SettingsParamsSection({ workspaceId, ...props }: SettingsParamsSectionProps) {
    const resource = connectionResource(originName(), workspaceId, props.connection.id);
    const [view, setView] = usePairsView(
        resource,
        CONNECTION_PARAMS_TABLE,
        usePreferenceValue('editor.paramsView'),
    );
    const View = PARAMS_VIEWS[view];

    return (
        <div className="flex min-w-0 flex-col" data-part="connection-params">
            <EffectiveUrl connection={props.connection} environment={props.environment} />
            <View {...props} onView={setView} resource={resource} />
        </div>
    );
}
