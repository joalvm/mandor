import { ChevronDownIcon } from '@mandor/icons';
import { useMessages } from '@mandor/i18n';
import { CONNECTION_TRANSPORTS, type ConnectionTransport } from '@mandor/schema';
import { Button, Menu, MenuContent, MenuItem, MenuTrigger } from '@mandor/ui';

import { TRANSPORT_LABELS } from '../../lib/transport-labels.js';
import { TransportLogo } from '../transport/TransportLogo.js';

type TransportSelectProps = {
    onChange: (transport: ConnectionTransport) => void;
    value: ConnectionTransport;
};

/**
 * The transport a connection speaks, as the first part of its address bar: its logo and name
 * and the chevron of a list that offers the three. Choosing another moves the url to the scheme
 * the new transport dials, so the bar never keeps an address the transport could not mean.
 *
 * It draws no edge: it lives inside an `AddressBar`, which owns the edge and the focus.
 */
export function TransportSelect({ onChange, value }: TransportSelectProps) {
    const messages = useMessages('connections');

    return (
        <Menu checkable>
            <MenuTrigger>
                <Button
                    aria-label={`${messages('transport')} ${messages(TRANSPORT_LABELS[value])}`}
                    className="h-field shrink-0 rounded-e-none border-0 px-pad-control"
                    data-part="transport-select"
                    variant="ghost"
                >
                    <TransportLogo transport={value} />
                    <span className="min-w-0 truncate">{messages(TRANSPORT_LABELS[value])}</span>
                    <ChevronDownIcon size="sm" />
                </Button>
            </MenuTrigger>
            <MenuContent>
                {CONNECTION_TRANSPORTS.map((transport) => (
                    <MenuItem
                        checked={transport === value}
                        key={transport}
                        onSelect={() => {
                            onChange(transport);
                        }}
                    >
                        <TransportLogo transport={transport} />
                        {messages(TRANSPORT_LABELS[transport])}
                    </MenuItem>
                ))}
            </MenuContent>
        </Menu>
    );
}
