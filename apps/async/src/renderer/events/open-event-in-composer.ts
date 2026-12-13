import { collectionStore, nodeAt } from '@mandor/collections';
import {
    type CollectionItemFields,
    parseCollectionItem,
    parseMessageItem,
    parseResourceUri,
} from '@mandor/schema';
import { fireAndForget, selectActiveTabId, selectTabs, shellStore } from '@mandor/shell';

import { type ItemForTab, readItemIntoTab } from '../composer/read-item-into-tab.js';
import { type ComposerEvent, composerEventsStore } from './composer-events-store.js';

/**
 * Async composes its events inside the connection that sends them: choosing an event in the
 * tree loads it into the composer of the connection the user is working in, instead of opening
 * a tab of its own. The connection the user is working in is the active tab of the focused
 * group when it is a connection; any other connection tab of the group comes after. With no
 * connection open, the event has nowhere to land and the caller opens the tab it always did.
 */
export function openEventInComposer(resource: string): boolean {
    const parts = parseResourceUri(resource);

    if (parts.scope !== 'workspace') {
        return false;
    }

    const shell = shellStore.getState();
    const connections = selectTabs(shell).filter((tab) => tab.kind === 'connection');
    const target = connections.find((tab) => tab.id === selectActiveTabId(shell)) ?? connections[0];

    if (target === undefined) {
        return false;
    }

    const node = nodeAt(collectionStore.getState().nodes, parts.path);

    if (node?.kind !== 'item') {
        return false;
    }

    fireAndForget(
        load({
            connectionId: target.id,
            name: node.name,
            path: parts.path,
            resource,
            workspaceId: parts.workspace,
        }),
    );

    return true;
}

/** What a composer opens with when the file could not be read or is not an event. */
const EMPTY_EVENT: Pick<ComposerEvent, 'expectAck' | 'payload' | 'payloadType' | 'schema'> = {
    expectAck: { enabled: false, timeoutMs: 10_000 },
    payload: '',
    payloadType: 'json',
    schema: '',
};

function eventOf(fields: CollectionItemFields | null): typeof EMPTY_EVENT {
    if (fields === null) {
        return EMPTY_EVENT;
    }

    try {
        const item = parseMessageItem(parseCollectionItem(fields));

        return {
            expectAck: item.expectAck ?? EMPTY_EVENT.expectAck,
            payload: item.payload,
            payloadType: item.payloadType,
            schema: item.schema ?? '',
        };
    } catch {
        return EMPTY_EVENT;
    }
}

function load(input: ItemForTab): Promise<void> {
    return readItemIntoTab(input, (fields) => {
        composerEventsStore.getState().select(input.connectionId, {
            ...eventOf(fields),
            eventName: input.name,
            eventResource: input.resource,
        });
    });
}
