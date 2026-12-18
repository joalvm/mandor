import { useMessages } from '@mandor/i18n';
import { Badge, IconButton, Tooltip } from '@mandor/ui';

import type { DialedElsewhere } from '../../lib/dialed-target.js';
import { settingNamesOf, wordsOf } from '../../lib/elsewhere-words.js';

type ConnectedElsewherePillProps = { dialedElsewhere: DialedElsewhere };

type ReconnectButtonProps = {
    dialedElsewhere: DialedElsewhere | undefined;
    onReconnect: () => void;
};

/**
 * The pill of a socket that is open with what it was dialed with, which is no longer what is
 * written: no time on it, the bar is one line, and what it holds is in the tooltip: the address
 * it went to, or the names of the settings that changed, never their values.
 */
export function ConnectedElsewherePill({ dialedElsewhere }: ConnectedElsewherePillProps) {
    const messages = useMessages('connections');
    const { changes, url } = dialedElsewhere;
    const tooltip = changes.includes('address')
        ? messages('dialedAddress', { url })
        : messages('dialedSettings', {
              what: settingNamesOf(changes)
                  .map((name) => messages(name))
                  .join(', '),
          });

    return (
        <Tooltip content={tooltip}>
            <span className="inline-flex shrink-0" data-part="connection-dialed-elsewhere">
                <Badge className="h-5 gap-gap-icon-text px-1.5 font-semibold" tone="warning">
                    <span aria-hidden className="size-1.5 rounded-full bg-current" />
                    <span className="whitespace-nowrap" data-part="connection-state">
                        {messages(wordsOf(dialedElsewhere).pill)}
                    </span>
                </Badge>
            </span>
        </Tooltip>
    );
}

/** Takes the socket to what is written now; there is nothing to take it to while it is what was dialed. */
export function ReconnectButton({ dialedElsewhere, onReconnect }: ReconnectButtonProps) {
    const messages = useMessages('connections');

    if (dialedElsewhere === undefined) {
        return null;
    }

    return (
        <IconButton
            icon="refresh"
            label={messages(wordsOf(dialedElsewhere).button)}
            onClick={onReconnect}
            size="sm"
        />
    );
}
