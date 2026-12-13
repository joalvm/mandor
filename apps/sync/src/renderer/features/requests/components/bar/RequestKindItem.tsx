import { useMessages } from '@mandor/i18n';
import { Icon, type IconName } from '@mandor/icons';
import { GRAPHQL_REQUEST_ITEM_KIND, REQUEST_ITEM_KIND, type SendableKind } from '@mandor/schema';
import { MenuItem } from '@mandor/ui';

/** The glyph of each kind: the protocol it speaks, as the trail of the request shows it. */
const KIND_ICON: Record<SendableKind, IconName> = {
    [GRAPHQL_REQUEST_ITEM_KIND]: 'graphql',
    [REQUEST_ITEM_KIND]: 'http',
};

const KIND_LABEL: Record<SendableKind, 'graphqlRequest' | 'httpRequest'> = {
    [GRAPHQL_REQUEST_ITEM_KIND]: 'graphqlRequest',
    [REQUEST_ITEM_KIND]: 'httpRequest',
};

type RequestKindItemProps = {
    /** The kind the request speaks now; a new request has none yet. */
    checked?: boolean | undefined;
    kind: SendableKind;
    onPick: (kind: SendableKind) => void;
};

/** One kind of request in a menu, by its glyph and its name: what the add makes, what a loose request turns into. */
export function RequestKindItem({ checked = false, kind, onPick }: RequestKindItemProps) {
    const labels = useMessages('requests');

    return (
        <MenuItem
            checked={checked}
            onSelect={() => {
                onPick(kind);
            }}
        >
            <Icon name={KIND_ICON[kind]} />
            {labels(KIND_LABEL[kind])}
        </MenuItem>
    );
}
