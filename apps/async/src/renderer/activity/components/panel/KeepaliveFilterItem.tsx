import { KeepaliveIcon } from '@mandor/icons';
import { useMessages } from '@mandor/i18n';
import { MenuItem } from '@mandor/ui';

type KeepaliveFilterItemProps = {
    /** Whether the timeline draws the pings, pongs and keepalives of the protocol. */
    checked: boolean;
    /** Whether the timeline holds any: a connection that speaks no protocol has none to show. */
    present: boolean;
    onToggle: () => void;
};

/** The line of the filter that draws the heartbeat of a GraphQL connection, hidden at rest. */
export function KeepaliveFilterItem({ checked, onToggle, present }: KeepaliveFilterItemProps) {
    const messages = useMessages('connections');

    if (!present) {
        return null;
    }

    return (
        <MenuItem checked={checked} onSelect={onToggle}>
            <span aria-hidden="true" className="flex shrink-0 items-center text-text-secondary">
                <KeepaliveIcon size="sm" />
            </span>
            {messages('filterKeepalive')}
        </MenuItem>
    );
}
