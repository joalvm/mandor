import { useMessages } from '@mandor/i18n';

import { SendTargetButton } from '../../../../outbound/components/panel/SendTargetButton.js';
import { SendTargetPopover } from '../../../../outbound/components/panel/SendTargetPopover.js';
import { useSendChoices } from '../../../../outbound/hooks/useSendChoices.js';
import type { OutboundTarget } from '../../../../outbound/outbound-port.js';

type MessageSendProps = {
    onSend: (target: OutboundTarget) => void;
    /** Read when the button is pressed, so the list is never a stale copy of what is up. */
    targets: () => OutboundTarget[];
};

/**
 * Where this message goes. One live connection is not a choice and takes it without asking;
 * several are, and so is having none, because then the choice is which one to open.
 */
export function MessageSend({ onSend, targets }: MessageSendProps) {
    const { choices, onOpenChange, pick } = useSendChoices({ liveFirst: true, onSend, targets });

    return (
        <SendTargetPopover choices={choices} onOpenChange={onOpenChange}>
            <SendNowhere choices={choices} />
            {(choices ?? []).map((each) => (
                <SendTargetButton key={each.id} onPick={pick} target={each} />
            ))}
        </SendTargetPopover>
    );
}

function SendNowhere({ choices }: { choices: OutboundTarget[] | null }) {
    const messages = useMessages('messages');

    if (choices?.length !== 0) {
        return null;
    }

    return <p className="text-sm text-text-secondary">{messages('sendNowhere')}</p>;
}
