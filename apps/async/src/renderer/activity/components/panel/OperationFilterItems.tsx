import { GraphqlIcon } from '@mandor/icons';
import { useMessages } from '@mandor/i18n';
import { MenuItem, MenuSeparator } from '@mandor/ui';

import type { TimelineOperation } from '../../lib/operations-in.js';

type OperationFilterItemsProps = {
    /** The operation the timeline is held to; none draws every one. */
    held: string | null;
    onHold: (operationId: string | null) => void;
    operations: readonly TimelineOperation[];
};

/**
 * One line for each operation the timeline speaks of, under a rule of their own. Choosing the
 * one held lifts the hold: the menu has no other way to say «all of them».
 */
export function OperationFilterItems({ held, onHold, operations }: OperationFilterItemsProps) {
    const messages = useMessages('connections');

    if (operations.length === 0) {
        return null;
    }

    return (
        <>
            <MenuSeparator />
            {operations.map(({ name, operationId }) => (
                <MenuItem
                    checked={held === operationId}
                    key={operationId}
                    onSelect={() => {
                        onHold(held === operationId ? null : operationId);
                    }}
                >
                    <span
                        aria-hidden="true"
                        className="flex shrink-0 items-center text-text-secondary"
                    >
                        <GraphqlIcon size="sm" />
                    </span>
                    {name ?? messages('operationAnonymous')}
                </MenuItem>
            ))}
        </>
    );
}
