import { useMessages } from '@mandor/i18n';
import type { IconName } from '@mandor/icons';
import { GRAPHQL_REQUEST_ITEM_KIND, REQUEST_ITEM_KIND, type SendableKind } from '@mandor/schema';
import { registerCommand } from '@mandor/shell';
import { useEffect } from 'react';

import { LOOSE_REQUEST_WORD } from '../lib/loose-resource.js';
import { openLooseRequest } from '../lib/open-loose-request.js';

type NewRequestCommand = { icon: IconName; id: string; kind: SendableKind; title: string };

/** One command per kind of request, HTTP first: the palette offers what the add of the strip does. */
const NEW_REQUEST_COMMANDS: readonly NewRequestCommand[] = [
    { icon: 'http', id: 'request.new', kind: REQUEST_ITEM_KIND, title: 'commands:newRequest' },
    {
        icon: 'graphql',
        id: 'request.newGraphql',
        kind: GRAPHQL_REQUEST_ITEM_KIND,
        title: 'commands:newGraphqlRequest',
    },
];

/**
 * Puts in the palette the commands that open a request saved nowhere, of HTTP or GraphQL, in the
 * group in front. They need an open workspace: without one there is nowhere to send from.
 */
export function useNewRequestCommands(): void {
    const messages = useMessages('requests');

    // The name a new request wears is read in the language of the window: a new language
    // registers the commands again.
    useEffect(() => {
        const stops = NEW_REQUEST_COMMANDS.map(({ icon, id, kind, title }) =>
            registerCommand({
                category: 'commands:categoryWorkspace',
                icon,
                id,
                run: (state) => {
                    openLooseRequest(state.activeGroupId, kind, messages(LOOSE_REQUEST_WORD[kind]));
                },
                title,
                when: (state) => state.activeWorkspaceId !== null,
            }),
        );

        return () => {
            for (const stop of stops) {
                stop();
            }
        };
    }, [messages]);
}
