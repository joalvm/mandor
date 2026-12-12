import { useEditorVariables } from '@mandor/env';
import { useMessages } from '@mandor/i18n';
import {
    GRAPHQL_PROTOCOL_CHOICES,
    type Connection,
    type Environment,
    type GraphqlOptions,
    type GraphqlProtocolChoice,
    type Variable,
} from '@mandor/schema';
import { CodeEditor, NumberInput, Select, SettingRow } from '@mandor/ui';
import { useMemo } from 'react';

import { resolvedGraphql } from '../../lib/connection-settings.js';
import type { ConnectionWrite } from '../../lib/pending-connection-write.js';
import { GraphqlSchemaRow } from './GraphqlSchemaRow.js';

type GraphqlSettingsRowsProps = {
    connection: Connection;
    environment: Environment | undefined;
    onConnectionChange: (changes: ConnectionWrite) => void;
    onVariablesChange: (variables: readonly Variable[]) => void;
};

const PROTOCOL_LABELS: Record<GraphqlProtocolChoice, string> = {
    auto: 'graphqlProtocolAuto',
    'graphql-transport-ws': 'graphqlProtocolModern',
    'graphql-ws': 'graphqlProtocolLegacy',
};

/**
 * The rows a GraphQL connection dials with: the subprotocol its server speaks, what the socket
 * greets it with — its `{{variables}}` painted as anywhere else —, where the types of the server
 * come from, and then the waits, side by side with the handshake timeout that follows them: how
 * long the server may take to confirm and how often the client pings. Every change writes the
 * graphql group as the file has it, so the entries it does not touch stay as they were.
 */
export function GraphqlSettingsRows({
    connection,
    environment,
    onConnectionChange,
    onVariablesChange,
}: GraphqlSettingsRowsProps) {
    const messages = useMessages('connections');
    const graphql = resolvedGraphql(connection);
    const variables = useEditorVariables({ environment, onVariablesChange });
    const options = useMemo(
        () => ({ lineNumbers: 'off' as const, variables: variables.editor }),
        [variables.editor],
    );

    function write(part: Partial<GraphqlOptions>): void {
        onConnectionChange({ graphql: { ...connection.graphql, ...part } });
    }

    return (
        <>
            <SettingRow help={messages('graphqlProtocolHelp')} label={messages('graphqlProtocol')}>
                <Select
                    label={messages('graphqlProtocol')}
                    onValueChange={(protocol) => {
                        write({ protocol });
                    }}
                    options={GRAPHQL_PROTOCOL_CHOICES.map((entry) => ({
                        label: messages(PROTOCOL_LABELS[entry]),
                        value: entry,
                    }))}
                    value={graphql.protocol}
                />
            </SettingRow>
            <SettingRow
                help={messages('graphqlConnectionParamsHelp', { variables: '{{variables}}' })}
                label={messages('graphqlConnectionParams')}
                stacked
            >
                <div
                    className="h-32 min-w-0 overflow-hidden rounded-md border border-border-strong"
                    data-part="graphql-connection-params"
                >
                    <CodeEditor
                        labels={{ editor: messages('graphqlConnectionParamsEditor') }}
                        language="json"
                        modelKey={`${connection.id}-graphql-connection-params`}
                        onValueChange={(connectionParams) => {
                            write({ connectionParams });
                        }}
                        options={options}
                        value={graphql.connectionParams}
                    />
                </div>
                {variables.popover}
            </SettingRow>
            <GraphqlSchemaRow
                connection={connection}
                onChoose={(schema) => {
                    write({ schema });
                }}
            />
            <SettingRow
                help={messages('graphqlAckTimeoutHelp')}
                label={messages('graphqlAckTimeout')}
            >
                <NumberInput
                    label={messages('graphqlAckTimeout')}
                    min={1}
                    onNumber={(ackTimeoutMs) => {
                        write({ ackTimeoutMs });
                    }}
                    unit={messages('unitMs')}
                    value={graphql.ackTimeoutMs}
                />
            </SettingRow>
            <SettingRow
                help={messages('graphqlPingIntervalHelp')}
                label={messages('graphqlPingInterval')}
            >
                <NumberInput
                    label={messages('graphqlPingInterval')}
                    onNumber={(pingIntervalMs) => {
                        write({ pingIntervalMs });
                    }}
                    unit={messages('unitMs')}
                    value={graphql.pingIntervalMs}
                />
            </SettingRow>
        </>
    );
}
