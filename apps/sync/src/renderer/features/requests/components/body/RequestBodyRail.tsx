import { useMessages } from '@mandor/i18n';
import type { RequestBodyType } from '@mandor/schema';
import { fireAndForget } from '@mandor/shell';
import {
    EditorRail,
    EditorRailButton,
    EditorRailPalette,
    EditorRailRule,
    type CodeEditorHandle,
} from '@mandor/ui';
import type { ComponentType, RefObject } from 'react';

import {
    BEAUTIFIES,
    BODY_TYPE_GROUPS,
    BODY_TYPE_ICONS,
    BODY_TYPE_KEYS,
    bodyTypeOf,
    writesText,
} from './body-kinds.js';
import { UrlencodedRailActions } from './UrlencodedBody.js';

type RequestBodyRailProps = {
    /** The editor of the text of the body, which lays it out when its kind has a layout. */
    editor: RefObject<CodeEditorHandle | null>;
    /** The request the body belongs to: what a kind keeps with it while the request stays open. */
    modelKey: string;
    /** The body the schema asks for, or nothing while there is no schema to generate from. */
    onGenerate?: (() => void) | undefined;
    onTypeChange: (type: RequestBodyType) => void;
    type: RequestBodyType;
};

type BodyToolsProps = Pick<RequestBodyRailProps, 'editor' | 'onGenerate' | 'type'>;

/**
 * What can be done to the text of a body: lay it out, or write it anew from its schema. A body
 * that is filled in a table or points to a file has no text, so its rail ends at the kind; and a
 * text with neither action draws no line that would part nothing.
 */
function BodyTools({ editor, onGenerate, type }: BodyToolsProps) {
    const labels = useMessages('requests');
    const words = useMessages('editor');
    const formats = BEAUTIFIES[type];
    const generates = onGenerate !== undefined;

    if (!writesText(type) || (!formats && !generates)) {
        return null;
    }

    return (
        <>
            <EditorRailRule />
            <BodyFormat editor={editor} label={words('format')} shown={formats} />
            <BodyGenerate label={labels('generateFromSchema')} onGenerate={onGenerate} />
        </>
    );
}

type BodyFormatProps = {
    editor: RefObject<CodeEditorHandle | null>;
    label: string;
    shown: boolean;
};

function BodyFormat({ editor, label, shown }: BodyFormatProps) {
    if (!shown) {
        return null;
    }

    return (
        <EditorRailButton
            icon="format"
            label={label}
            onClick={() => {
                // The layout is the editor's to run; the rail never waits for it.
                fireAndForget(editor.current?.run('format'));
            }}
        />
    );
}

type BodyGenerateProps = { label: string; onGenerate: (() => void) | undefined };

function BodyGenerate({ label, onGenerate }: BodyGenerateProps) {
    if (onGenerate === undefined) {
        return null;
    }

    return <EditorRailButton icon="generate" label={label} onClick={onGenerate} />;
}

/** The buttons a kind adds under its own kind, which only some have: the others end the rail there. */
const KIND_ACTIONS: Partial<Record<RequestBodyType, ComponentType<{ modelKey: string }>>> = {
    urlencoded: UrlencodedRailActions,
};

function KindActions({ modelKey, type }: Pick<RequestBodyRailProps, 'modelKey' | 'type'>) {
    const Actions = KIND_ACTIONS[type];

    if (Actions === undefined) {
        return null;
    }

    return <Actions modelKey={modelKey} />;
}

/**
 * The rail beside the body of a request: the kind it is, picked from one list grouped by family,
 * and under it what can be done to its text. The button shows the kind chosen, and its tooltip
 * names it.
 */
export function RequestBodyRail({
    editor,
    modelKey,
    onGenerate,
    onTypeChange,
    type,
}: RequestBodyRailProps) {
    const labels = useMessages('requests');
    const words = useMessages('editor');

    return (
        <EditorRail label={words('rail')}>
            <EditorRailPalette
                detail={labels(BODY_TYPE_KEYS[type])}
                groups={BODY_TYPE_GROUPS.map((group) => ({
                    label: labels(group.key),
                    options: group.types.map((each) => ({
                        icon: BODY_TYPE_ICONS[each],
                        label: labels(BODY_TYPE_KEYS[each]),
                        value: each,
                    })),
                }))}
                icon={BODY_TYPE_ICONS[type]}
                label={labels('bodyType')}
                onValueChange={(value) => {
                    const next = bodyTypeOf(value);

                    if (next !== undefined) {
                        onTypeChange(next);
                    }
                }}
                value={type}
            />
            <BodyTools editor={editor} onGenerate={onGenerate} type={type} />
            <KindActions modelKey={modelKey} type={type} />
        </EditorRail>
    );
}
