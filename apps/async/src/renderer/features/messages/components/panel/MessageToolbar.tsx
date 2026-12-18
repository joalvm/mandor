import { useMessages } from '@mandor/i18n';
import { Input } from '@mandor/ui';

import { MessageDestination } from './MessageDestination.js';

type MessageToolbarProps = {
    channel: string;
    onChannelChange: (channel: string) => void;
};

/**
 * What the message goes out on, and where it is going. The tree has no room for either and a row
 * that showed neither would lie by omission. How it is read and the send itself sit in the rail of
 * each section, beside the text they act on.
 */
export function MessageToolbar({ channel, onChannelChange }: MessageToolbarProps) {
    const messages = useMessages('messages');

    return (
        <div
            className="flex h-header shrink-0 items-center gap-gap-control px-pad-panel"
            data-part="message-toolbar"
        >
            <Input
                className="min-w-0 flex-1"
                label={messages('channelLabel')}
                onValueChange={onChannelChange}
                placeholder={messages('noChannel')}
                value={channel}
            />
            <MessageDestination />
        </div>
    );
}
