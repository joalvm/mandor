import { ItemBody, ItemKind } from '@mandor/collections';
import { GraphqlIcon } from '@mandor/icons';
import { OPERATION_ITEM_KIND } from '@mandor/schema';
import { Card } from '@mandor/ui';

import { openOperationInComposer } from '../../operation-composer/open-operation-in-composer.js';
import { OperationPanel } from './components/panel/OperationPanel.js';
import { operationsStore } from './operations-store.js';

/**
 * What Async knows that the collection does not: an item of kind operation is drawn by this
 * feature. Choosing an operation lands it in the composer of the GraphQL connection the user
 * works in, and only when no such connection is in front does it fall through to a tab of its own.
 */
export function OperationItemKind() {
    return (
        <ItemKind
            component={GraphqlIcon}
            kind={OPERATION_ITEM_KIND}
            newLabel="messages:newGraphqlOperation"
            open={openOperationInComposer}
            release={(resource) => {
                operationsStore.getState().forget(resource);
            }}
        >
            <ItemBody>
                <Card>
                    <OperationPanel />
                </Card>
            </ItemBody>
        </ItemKind>
    );
}
