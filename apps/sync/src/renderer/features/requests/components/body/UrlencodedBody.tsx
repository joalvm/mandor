import { KeyValueJson, KeyValueJsonActions, KeyValueJsonText, type PairsView } from '@mandor/env';
import { useMessages } from '@mandor/i18n';
import type { Environment, RequestBody, RequestBodyOf, Variable } from '@mandor/schema';
import { EditorRailRule } from '@mandor/ui';
import type { ComponentType, PropsWithChildren } from 'react';

import { useParamsView } from '../../hooks/useParamsView.js';
import { URLENCODED_TABLE } from '../../lib/json-table-of.js';
import { RequestPairs } from '../pairs/RequestPairs.js';
import { BodyFields } from './BodyFields.js';

/** What the pieces of the urlencoded body are handed: its fields, and where they are written. */
export type UrlencodedBodyProps = {
    body: RequestBodyOf<'urlencoded'>;
    environment: Environment | undefined;
    /** The request the fields belong to: the view and the text are kept with it. */
    modelKey: string;
    onChange: (body: RequestBody) => void;
    onVariablesChange: (variables: readonly Variable[]) => void;
};

type UrlencodedViewProps = UrlencodedBodyProps & { onView: (view: PairsView) => void };

/** The fields as the rows of a table, with the way to their JSON beside the tools of the table. */
function UrlencodedRows({
    body,
    environment,
    onChange,
    onVariablesChange,
    onView,
}: UrlencodedViewProps) {
    const labels = useMessages('requests');

    return (
        <BodyFields>
            <RequestPairs
                environment={environment}
                lines={body.fields}
                onChange={(fields) => {
                    onChange({ fields, type: 'urlencoded' });
                }}
                onOpenJson={() => {
                    onView('json');
                }}
                onVariablesChange={onVariablesChange}
                title={labels('bodyUrlencoded')}
            />
        </BodyFields>
    );
}

/** The fields as JSON: the text, with its bar in the rail beside it that the body already has. */
function UrlencodedJson() {
    return <KeyValueJsonText />;
}

const URLENCODED_VIEWS: Readonly<Record<PairsView, ComponentType<UrlencodedViewProps>>> = {
    json: UrlencodedJson,
    rows: UrlencodedRows,
};

/**
 * The fields of a url-encoded body, as the lines of a table or as the JSON object they say. The
 * rows are the same in both: the body holds them, and the view is the person's to pick.
 */
export function UrlencodedBody(props: UrlencodedBodyProps) {
    const [view, setView] = useParamsView(props.modelKey, URLENCODED_TABLE);
    const View = URLENCODED_VIEWS[view];

    return <View {...props} onView={setView} />;
}

/** The rows view has no JSON to share: the frame stands as it is. */
function UrlencodedScopeRows({ children }: PropsWithChildren<UrlencodedViewProps>) {
    return children;
}

/** The root of the JSON view, which holds the text and the bar and lies over both of them. */
function UrlencodedScopeJson({
    body,
    children,
    environment,
    modelKey,
    onChange,
    onVariablesChange,
    onView,
}: PropsWithChildren<UrlencodedViewProps>) {
    const labels = useMessages('requests');

    return (
        <KeyValueJson
            environment={environment}
            lines={body.fields}
            onClose={() => {
                onView('rows');
            }}
            onLinesChange={(fields) => {
                onChange({ fields: [...fields], type: 'urlencoded' });
            }}
            onVariablesChange={onVariablesChange}
            resource={modelKey}
            table={URLENCODED_TABLE}
            title={labels('bodyUrlencoded')}
        >
            {children}
        </KeyValueJson>
    );
}

const URLENCODED_SCOPES: Readonly<
    Record<PairsView, ComponentType<PropsWithChildren<UrlencodedViewProps>>>
> = {
    json: UrlencodedScopeJson,
    rows: UrlencodedScopeRows,
};

/**
 * What the text of the JSON view and its bar share, around the frame that holds both: the view
 * and the rail of the body are siblings, and they read one JSON between them.
 */
export function UrlencodedScope(props: PropsWithChildren<UrlencodedBodyProps>) {
    const [view, setView] = useParamsView(props.modelKey, URLENCODED_TABLE);
    const Scope = URLENCODED_SCOPES[view];

    return <Scope {...props} onView={setView} />;
}

function NoRailActions(): null {
    return null;
}

/** The bar of the JSON view: a line apart from the kind of the body, and then its own buttons. */
function JsonRailActions() {
    return (
        <>
            <EditorRailRule />
            <KeyValueJsonActions />
        </>
    );
}

const URLENCODED_RAIL_ACTIONS: Readonly<Record<PairsView, ComponentType>> = {
    json: JsonRailActions,
    rows: NoRailActions,
};

type UrlencodedRailActionsProps = { modelKey: string };

/**
 * What the rail of the body adds while the fields are written as JSON: the way back to the table,
 * the layout and the style of the objects. In the table the rail ends at the kind of the body.
 */
export function UrlencodedRailActions({ modelKey }: UrlencodedRailActionsProps) {
    const [view] = useParamsView(modelKey, URLENCODED_TABLE);
    const Actions = URLENCODED_RAIL_ACTIONS[view];

    return <Actions />;
}
