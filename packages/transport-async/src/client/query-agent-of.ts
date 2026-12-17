import type { Agent } from 'node:http';

import { preparedAgentOf } from './prepared-agent-of.js';

/** The entries the protocol writes itself: one written under the same name would replace it. */
const PROTOCOL_ENTRIES: ReadonlySet<string> = new Set(['EIO', 'sid', 'transport']);

/** The address a client is given when its query goes out by the agent instead. */
export function withoutQuery(uri: string): string {
    return uri.replace(/\?[^#]*/u, '');
}

/**
 * An agent that sends the query of the address as it was written, ahead of the one of the
 * protocol. The Socket.IO clients build theirs from an object, which keeps one value per name and
 * encodes it again.
 */
export function queryAgentOf(search: string, agent: Agent): Agent {
    const written = writtenEntriesOf(search);

    if (written === '') {
        return agent;
    }

    return preparedAgentOf(agent, (request) => {
        // By a function: a `$` the user wrote is no pattern of the replacement.
        request.path = request.path.replace(/\?|$/u, () => `?${written}&`);
    });
}

function writtenEntriesOf(search: string): string {
    return search
        .slice(1)
        .split('&')
        .filter((entry) => {
            const [name] = new URLSearchParams(entry).keys();

            return name !== undefined && !PROTOCOL_ENTRIES.has(name);
        })
        .join('&');
}
