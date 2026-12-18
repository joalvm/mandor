import { useEditorVariables } from '@mandor/env';
import { useEditorIssueMessage } from '@mandor/i18n';
import {
    bodyFilePathSchema,
    type Environment,
    type RequestBody,
    type RequestBodyType,
    type Variable,
} from '@mandor/schema';
import { EditorRailFrame, schemaLintOf, type CodeEditorHandle } from '@mandor/ui';
import { useMemo, useRef, useState, type ComponentType, type PropsWithChildren } from 'react';

import { bodyFileOf } from '../../lib/body-file.js';
import { bodyAfterKindChange } from './body-kinds.js';
import { RequestBodyChoices } from './RequestBodyChoices.js';
import { RequestBodyRail } from './RequestBodyRail.js';
import { RequestBodyView, type BodyViewProps } from './RequestBodyView.js';
import { UrlencodedScope } from './UrlencodedBody.js';

type RequestBodyEditorProps = {
    body: RequestBody;
    /** The environment in force: the `{{var}}` of the body read their tone from it. */
    environment: Environment | undefined;
    /** The JSON Schema the body promises, as text; the margin checks the content against it. */
    bodySchema?: string | undefined;
    /** Who owns the text: two views of one request share the document and its undo. */
    modelKey: string;
    onChange: (body: RequestBody) => void;
    /** The body the schema asks for, or nothing while there is no schema to generate from. */
    onGenerate?: (() => void) | undefined;
    /** The variables the body names and nobody declared, handed over to be declared. */
    onVariablesChange: (variables: readonly Variable[]) => void;
};

/**
 * What gets sent, one editor per kind of body. The kind is a choice; the content keeps its
 * `{{var}}` as written, because resolving happens on the way out and never on disk.
 */
export function RequestBodyEditor({
    body,
    bodySchema,
    environment,
    modelKey,
    onChange,
    onGenerate,
    onVariablesChange,
}: RequestBodyEditorProps) {
    // The schema is read on every check of the margin; one read per schema written keeps the identity.
    const schemaLint = useMemo(() => schemaLintOf(bodySchema), [bodySchema]);
    const variables = useEditorVariables({ environment, onVariablesChange });
    // Every mark of the margin is read by whoever writes the body, in their language.
    const issueMessage = useEditorIssueMessage();
    /** The editor compares these by identity: a new object each render would rebuild it. */
    const options = useMemo(
        () => ({
            schemaLint,
            translate: issueMessage,
            variables: variables.editor,
            wordWrap: 'on' as const,
        }),
        [issueMessage, schemaLint, variables.editor],
    );
    const editor = useRef<CodeEditorHandle>(null);
    const diskFile = bodyFileOf(body);
    /** The path as typed: it reaches the disk only once it is a path the disk takes. */
    const [file, setFile] = useState(diskFile);
    /** The path on disk the typed one was last set from. */
    const [seenFile, setSeenFile] = useState(diskFile);

    // The disk wins when another view changed the path behind this one's back. Set while
    // drawing, so no frame shows the stale path.
    if (seenFile !== diskFile) {
        setSeenFile(diskFile);
        setFile(diskFile);
    }

    function onFileChange(next: string): void {
        setFile(next);

        if (bodyFilePathSchema.safeParse(next).success) {
            onChange({ type: 'binary', file: next });
        }
    }

    const onTypeChange = (type: RequestBodyType) => {
        onChange(bodyAfterKindChange(body, type));
    };

    return (
        <div className="h-full min-h-0" data-part="request-body-editor">
            <RequestBodyScope
                body={body}
                environment={environment}
                modelKey={modelKey}
                onChange={onChange}
                onVariablesChange={onVariablesChange}
                type={body.type}
            >
                <RequestBodyFrame onTypeChange={onTypeChange} type={body.type}>
                    <RequestBodyView
                        body={body}
                        editor={editor}
                        environment={environment}
                        file={file}
                        modelKey={modelKey}
                        onChange={onChange}
                        onFileChange={onFileChange}
                        onVariablesChange={onVariablesChange}
                        options={options}
                        type={body.type}
                    />
                    <RequestBodyRail
                        editor={editor}
                        modelKey={modelKey}
                        onGenerate={onGenerate}
                        onTypeChange={onTypeChange}
                        type={body.type}
                    />
                </RequestBodyFrame>
            </RequestBodyScope>
            {variables.popover}
        </div>
    );
}

type RequestBodyFrameProps = PropsWithChildren<{
    onTypeChange: (type: RequestBodyType) => void;
    type: RequestBodyType;
}>;

/**
 * The frame of the body: the view of the kind and its rail, side by side. A request without a
 * body has neither: it offers the kinds to start from, and the frame appears with the one chosen.
 */
function RequestBodyFrame({ children, onTypeChange, type }: RequestBodyFrameProps) {
    if (type === 'none') {
        return <RequestBodyChoices onChoose={onTypeChange} />;
    }

    return <EditorRailFrame>{children}</EditorRailFrame>;
}

/** What a kind of body shares between its view and its rail, which sit side by side in the frame. */
type BodyScopeProps<T extends RequestBodyType> = PropsWithChildren<
    Pick<BodyViewProps<T>, 'body' | 'environment' | 'modelKey' | 'onChange' | 'onVariablesChange'>
>;

/** Most kinds share nothing: the view and the rail stand as they are. */
function NoScope({ children }: PropsWithChildren) {
    return children;
}

const BODY_SCOPES: { readonly [T in RequestBodyType]: ComponentType<BodyScopeProps<T>> } = {
    binary: NoScope,
    form: NoScope,
    json: NoScope,
    none: NoScope,
    text: NoScope,
    urlencoded: UrlencodedScope,
    xml: NoScope,
};

/** The scope of the kind the body is, around the frame that holds its view and its rail. */
function RequestBodyScope<T extends RequestBodyType>(props: BodyScopeProps<T> & { type: T }) {
    const Scope: ComponentType<BodyScopeProps<T>> = BODY_SCOPES[props.type];

    return <Scope {...props} />;
}
