import { Tooltip } from 'radix-ui';
import { useState, type ReactElement } from 'react';

import { useEditorRailSide } from './rail-context.js';

type EditorRailTipProps = {
    /** The one control the tooltip is for. */
    children: ReactElement;
    /** What the action does in the current state, under the name. */
    detail?: string | undefined;
    label: string;
    /** The keys that run the same action, drawn as keycaps after the name. */
    shortcut?: string | undefined;
    /** A layer of the same control is open: the tooltip stays out of its way. */
    suppressed?: boolean | undefined;
};

function TipDetail({ detail }: { detail: string | undefined }) {
    if (detail === undefined) {
        return null;
    }

    return <span data-part="editor-rail-tip-detail">{detail}</span>;
}

function TipKeys({ shortcut }: { shortcut: string | undefined }) {
    if (shortcut === undefined) {
        return null;
    }

    return (
        <span data-part="editor-rail-tip-keys">
            {shortcut.split('+').map((key) => (
                <kbd key={key}>{key}</kbd>
            ))}
        </span>
    );
}

/**
 * The tooltip of one rail button, on the side that faces the editor so it never covers the
 * button's neighbours. Its wait comes from the rail's provider: the first one after a pause, the
 * next ones at once.
 */
export function EditorRailTip({
    children,
    detail,
    label,
    shortcut,
    suppressed = false,
}: EditorRailTipProps) {
    const { towardEditor } = useEditorRailSide();
    // Always controlled: switching between the library's two modes is a warning of its own.
    const [open, setOpen] = useState(false);

    return (
        <Tooltip.Root onOpenChange={setOpen} open={open && !suppressed}>
            <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
            <Tooltip.Portal>
                <Tooltip.Content
                    className="z-tooltip"
                    data-part="editor-rail-tip"
                    side={towardEditor}
                    sideOffset={10}
                >
                    <span data-part="editor-rail-tip-label">{label}</span>
                    <TipDetail detail={detail} />
                    <TipKeys shortcut={shortcut} />
                </Tooltip.Content>
            </Tooltip.Portal>
        </Tooltip.Root>
    );
}
