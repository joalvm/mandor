import { useMessages } from '@mandor/i18n';
import {
    EditorRailSend,
    Popover,
    PopoverPanel,
    PopoverTrigger,
    useEditorRailSide,
} from '@mandor/ui';
import { useState } from 'react';

import { SendTargetButton } from '../../../../outbound/components/panel/SendTargetButton.js';
import { onlyLiveTarget } from '../../../../outbound/only-live-target.js';
import type { OutboundTarget } from '../../../../outbound/outbound-port.js';

type MessageSendProps = {
    onSend: (target: OutboundTarget) => void;
    /** Read when the button is pressed, so the list is never a stale copy of what is up. */
    targets: () => OutboundTarget[];
};

/**
 * Where this message goes. One live connection is not a choice and takes it without asking;
 * several are, and so is having none, because then the choice is which one to open. Which one
 * was picked last time is never remembered: it would turn a send into a surprise the day two
 * are up.
 */
export function MessageSend({ onSend, targets }: MessageSendProps) {
    const messages = useMessages('messages');
    const { towardEditor } = useEditorRailSide();
    const [choices, setChoices] = useState<OutboundTarget[] | null>(null);

    function onOpenChange(open: boolean): void {
        if (!open) {
            setChoices(null);

            return;
        }

        const found = targets();
        const only = onlyLiveTarget(found);
        const live = found.filter((each) => each.live);

        if (only !== undefined) {
            onSend(only);

            return;
        }

        setChoices(live.length === 0 ? found : live);
    }

    return (
        <Popover onOpenChange={onOpenChange} open={choices !== null}>
            <PopoverTrigger>
                <EditorRailSend label={messages('send')} />
            </PopoverTrigger>
            <PopoverPanel label={messages('sendTargets')} side={towardEditor}>
                <div className="flex flex-col" data-part="message-send">
                    <SendNowhere choices={choices} />
                    {(choices ?? []).map((each) => (
                        <SendTargetButton
                            key={each.id}
                            onPick={(target) => {
                                setChoices(null);
                                onSend(target);
                            }}
                            target={each}
                        />
                    ))}
                </div>
            </PopoverPanel>
        </Popover>
    );
}

function SendNowhere({ choices }: { choices: OutboundTarget[] | null }) {
    const messages = useMessages('messages');

    if (choices?.length !== 0) {
        return null;
    }

    return <p className="text-sm text-text-secondary">{messages('sendNowhere')}</p>;
}
