import { useMessages } from '@mandor/i18n';
import {
    EditorRailSend,
    Popover,
    PopoverPanel,
    PopoverTrigger,
    useEditorRailSide,
} from '@mandor/ui';
import type { PropsWithChildren } from 'react';

import type { OutboundTarget } from '../../outbound-port.js';

/** The children are the connections to pick from, and whatever the list says or offers around them. */
type SendTargetPopoverProps = PropsWithChildren<{
    /** What the list offers, or `null` while it is shut. */
    choices: OutboundTarget[] | null;
    onOpenChange: (open: boolean) => void;
}>;

/**
 * The send button of the editor rail, and the list of connections it opens toward the editor.
 * Pressing it asks `onOpenChange`, which either sends at once or fills `choices`.
 */
export function SendTargetPopover({ children, choices, onOpenChange }: SendTargetPopoverProps) {
    const messages = useMessages('messages');
    const { towardEditor } = useEditorRailSide();

    return (
        <Popover onOpenChange={onOpenChange} open={choices !== null}>
            <PopoverTrigger>
                <EditorRailSend label={messages('send')} />
            </PopoverTrigger>
            <PopoverPanel label={messages('sendTargets')} side={towardEditor}>
                <div className="flex flex-col" data-part="send-targets">
                    {children}
                </div>
            </PopoverPanel>
        </Popover>
    );
}
