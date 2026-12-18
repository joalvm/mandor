import { KeyValueJson, KeyValueJsonActions, KeyValueJsonText, type PairsView } from '@mandor/env';
import { useMessages } from '@mandor/i18n';
import type { Environment, RequestLine, Variable } from '@mandor/schema';
import { EditorRail, EditorRailFrame } from '@mandor/ui';
import type { ComponentType } from 'react';

import { PARAMS_TABLE } from '../../lib/json-table-of.js';
import { useParamsView } from '../../hooks/useParamsView.js';
import { RequestSectionBody } from '../panel/RequestSectionBody.js';
import { RequestPairs } from './RequestPairs.js';

type RequestParamsProps = {
    environment: Environment | undefined;
    /** The rows of the query, which are the truth: the JSON is what they say. */
    lines: RequestLine[];
    onChange: (lines: RequestLine[]) => void;
    /** The variables the pairs name and nobody declared, handed over to be declared. */
    onVariablesChange: (variables: readonly Variable[]) => void;
    /** The request the params belong to: the view is kept with it while it stays open. */
    resource: string;
    /** What the table is a table of. */
    title: string;
};

type ParamsViewProps = RequestParamsProps & { onView: (view: PairsView) => void };

/** The params as a table, with the way to their JSON beside the other tools of the table. */
function ParamsRows({
    environment,
    lines,
    onChange,
    onVariablesChange,
    onView,
    title,
}: ParamsViewProps) {
    return (
        <RequestSectionBody>
            <RequestPairs
                environment={environment}
                lines={lines}
                onChange={onChange}
                onOpenJson={() => {
                    onView('json');
                }}
                onVariablesChange={onVariablesChange}
                title={title}
            />
        </RequestSectionBody>
    );
}

/** The params as JSON: the text edge to edge of the card, as the body, with its bar beside it. */
function ParamsJson({
    environment,
    lines,
    onChange,
    onVariablesChange,
    onView,
    resource,
    title,
}: ParamsViewProps) {
    const words = useMessages('editor');

    return (
        <div className="h-full min-h-0" data-part="request-params-json">
            <KeyValueJson
                environment={environment}
                lines={lines}
                onClose={() => {
                    onView('rows');
                }}
                onLinesChange={(next) => {
                    onChange([...next]);
                }}
                onVariablesChange={onVariablesChange}
                resource={resource}
                table={PARAMS_TABLE}
                title={title}
            >
                <EditorRailFrame>
                    <KeyValueJsonText />
                    <EditorRail label={words('rail')}>
                        <KeyValueJsonActions />
                    </EditorRail>
                </EditorRailFrame>
            </KeyValueJson>
        </div>
    );
}

const PARAMS_VIEWS: Readonly<Record<PairsView, ComponentType<ParamsViewProps>>> = {
    json: ParamsJson,
    rows: ParamsRows,
};

/**
 * The params of a request, as the table of rows they are or as the JSON object they say. Both
 * are the same rows, written where the request keeps them; which one is on screen is the person's
 * to say and the window's to remember, and the setting only says where each request starts.
 */
export function RequestParams(props: RequestParamsProps) {
    const [view, setView] = useParamsView(props.resource, PARAMS_TABLE);
    const View = PARAMS_VIEWS[view];

    return <View {...props} onView={setView} />;
}
