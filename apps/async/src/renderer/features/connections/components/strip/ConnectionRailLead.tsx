import { useMessages } from '@mandor/i18n';
import type { ConnectionTransport } from '@mandor/schema';
import { isApplePlatform, shortcutLabel } from '@mandor/shell';
import { EditorRailButton, EditorRailRule, EditorRailSend } from '@mandor/ui';

type ConnectionRailLeadProps = {
    /** Whether an emission of this event waits for the ack of the server. */
    expectAckEnabled: boolean;
    onExpectAckChange: (enabled: boolean) => void;
    onSend: () => void;
    transport: ConnectionTransport;
};

/**
 * What every section of the event carries first in its rail: the send, and the ack it waits for
 * where the transport has one, and a line that parts them from the tools of the editor. The
 * message has no destination of its own, so the send is the first button and not a part of the
 * line of the address.
 */
export function ConnectionRailLead({
    expectAckEnabled,
    onExpectAckChange,
    onSend,
    transport,
}: ConnectionRailLeadProps) {
    const messages = useMessages('connections');

    return (
        <>
            <EditorRailSend
                label={messages('send')}
                onClick={onSend}
                shortcut={shortcutLabel('$mod+Enter', isApplePlatform())}
            />
            <WaitForAck
                enabled={expectAckEnabled}
                onChange={onExpectAckChange}
                transport={transport}
            />
            <EditorRailRule />
        </>
    );
}

type WaitForAckProps = {
    enabled: boolean;
    onChange: (enabled: boolean) => void;
    transport: ConnectionTransport;
};

/** Only a transport that names its events has an answer to wait for. */
function WaitForAck({ enabled, onChange, transport }: WaitForAckProps) {
    const messages = useMessages('connections');

    if (transport !== 'socketio') {
        return null;
    }

    return (
        <EditorRailButton
            active={enabled}
            icon="check-all"
            label={messages('ackSetting')}
            onClick={() => {
                onChange(!enabled);
            }}
        />
    );
}
