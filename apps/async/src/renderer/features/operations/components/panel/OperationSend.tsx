import { useMessages } from '@mandor/i18n';
import {
    Button,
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

type OperationSendProps = {
    onNewConnection: () => void;
    onSend: (target: OutboundTarget) => void;
    /** Read when the button is pressed, so the list is never a stale copy of what is there. */
    targets: () => OutboundTarget[];
};

/**
 * Where this operation goes. One GraphQL connection that is up is not a choice and takes it
 * without asking; any other case is, and the list always ends in the way to make a connection,
 * so the button is never a dead end. A connection that is shut is on the list too: it is opened
 * and the operation leaves once it has answered. Which one was picked last time is never
 * remembered: it would turn a send into a surprise the day two are up.
 */
export function OperationSend({ onNewConnection, onSend, targets }: OperationSendProps) {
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

        if (only !== undefined) {
            onSend(only);

            return;
        }

        setChoices(found);
    }

    return (
        <Popover onOpenChange={onOpenChange} open={choices !== null}>
            <PopoverTrigger>
                <EditorRailSend label={messages('send')} />
            </PopoverTrigger>
            <PopoverPanel label={messages('sendTargets')} side={towardEditor}>
                <div className="flex flex-col" data-part="operation-send">
                    <NoGraphqlConnection choices={choices} />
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
                    <div
                        className="mt-1 flex flex-col border-t border-border-subtle pt-1"
                        data-part="operation-send-new"
                    >
                        <Button
                            className="justify-start"
                            onClick={() => {
                                setChoices(null);
                                onNewConnection();
                            }}
                            size="sm"
                            variant="ghost"
                        >
                            {messages('newGraphqlConnection')}
                        </Button>
                    </div>
                </div>
            </PopoverPanel>
        </Popover>
    );
}

function NoGraphqlConnection({ choices }: { choices: OutboundTarget[] | null }) {
    const messages = useMessages('messages');

    if (choices?.length !== 0) {
        return null;
    }

    return <p className="px-2 py-1 text-sm text-text-secondary">{messages('sendNoGraphql')}</p>;
}
