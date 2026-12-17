import { useMessages } from '@mandor/i18n';
import {
    bodyFilePathSchema,
    type Environment,
    type RequestBody,
    type RequestBodyOf,
    type RequestBodyType,
    type Variable,
} from '@mandor/schema';
import { CodeEditor, Input, type CodeEditorHandle, type EditorOptions } from '@mandor/ui';
import type { ComponentType, PropsWithChildren, ReactNode, RefObject } from 'react';

import { RequestPairs } from '../pairs/RequestPairs.js';
import { LANGUAGE_OF_BODY } from './body-kinds.js';
import { RequestFormFields } from './RequestFormFields.js';

/** What the view of each kind of body is handed: its body, and what the editor holds for it. */
export type BodyViewProps<T extends RequestBodyType> = {
    body: RequestBodyOf<T>;
    editor: RefObject<CodeEditorHandle | null>;
    environment: Environment | undefined;
    /** The path being typed, which reaches the body only once the workspace keeps it. */
    file: string;
    modelKey: string;
    onChange: (body: RequestBody) => void;
    onFileChange: (next: string) => void;
    onVariablesChange: (variables: readonly Variable[]) => void;
    options: EditorOptions;
};

/**
 * The air of a body that is not an editor: tables and one line stand off the edges of the card,
 * and a form taller than the panel scrolls inside it instead of running under the card.
 */
function BodyFields({ children }: PropsWithChildren) {
    return (
        <div
            className="h-full min-h-0 overflow-y-auto px-pad-panel py-pad-control"
            data-part="request-body-fields"
        >
            {children}
        </div>
    );
}

/**
 * The one line of a binary body: a path inside the workspace, said in place when what was
 * typed would leave it.
 */
function BinaryBody({
    file,
    onFileChange,
}: {
    file: string;
    onFileChange: (next: string) => void;
}): ReactNode {
    const labels = useMessages('requests');
    const refused = file !== '' && !bodyFilePathSchema.safeParse(file).success;

    return (
        <BodyFields>
            <div className="flex flex-col gap-gap-tight" data-part="request-body-file">
                <Input
                    className="font-mono"
                    invalid={refused}
                    label={labels('binaryFile')}
                    onValueChange={onFileChange}
                    value={file}
                />
                <span className="text-xs text-text-secondary">
                    {refused ? labels('binaryFileRefused') : labels('binaryFileHelp')}
                </span>
            </div>
        </BodyFields>
    );
}

/** A body written as text, in the editor of the language it speaks. */
function TextBody({
    body,
    editor,
    modelKey,
    onChange,
    options,
}: BodyViewProps<'json' | 'text' | 'xml'>) {
    const labels = useMessages('requests');

    return (
        <div className="min-h-0 flex-1" data-part="request-body-content">
            <CodeEditor
                labels={{
                    editor: labels('bodyEditor'),
                }}
                language={LANGUAGE_OF_BODY[body.type]}
                modelKey={`${modelKey}-body`}
                onValueChange={(content) => {
                    onChange({ ...body, content });
                }}
                options={options}
                ref={editor}
                value={body.content}
            />
        </div>
    );
}

/** The pairs of a url-encoded body, written as the lines of a table. */
function UrlencodedBody({
    body,
    environment,
    onChange,
    onVariablesChange,
}: BodyViewProps<'urlencoded'>) {
    const labels = useMessages('requests');

    return (
        <BodyFields>
            <RequestPairs
                environment={environment}
                lines={body.fields}
                onChange={(fields) => {
                    onChange({ fields, type: 'urlencoded' });
                }}
                onVariablesChange={onVariablesChange}
                title={labels('bodyUrlencoded')}
            />
        </BodyFields>
    );
}

/** The fields of a multipart form, text and files alike. */
function FormBody({ body, environment, onChange, onVariablesChange }: BodyViewProps<'form'>) {
    return (
        <BodyFields>
            <RequestFormFields
                environment={environment}
                fields={body.fields}
                onChange={(fields) => {
                    onChange({ fields, type: 'form' });
                }}
                onVariablesChange={onVariablesChange}
            />
        </BodyFields>
    );
}

/** A request without a body has nothing to write. */
function NoBody(): null {
    return null;
}

const BODY_VIEWS: { readonly [T in RequestBodyType]: ComponentType<BodyViewProps<T>> } = {
    binary: BinaryBody,
    form: FormBody,
    json: TextBody,
    none: NoBody,
    text: TextBody,
    urlencoded: UrlencodedBody,
    xml: TextBody,
};

/** The view of the kind the body is, handed the body of that kind. */
export function RequestBodyView<T extends RequestBodyType>(props: BodyViewProps<T> & { type: T }) {
    const View: ComponentType<BodyViewProps<T>> = BODY_VIEWS[props.type];

    return <View {...props} />;
}
