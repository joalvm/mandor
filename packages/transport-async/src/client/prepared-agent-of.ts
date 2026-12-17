import { Agent as HttpAgent, type ClientRequest } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';

type AddRequest = (request: ClientRequest, options: unknown) => void;

/** The agent given (a proxy), or a fresh one for the scheme, as when none is given. */
export function baseAgentOf(secure: boolean, agent: HttpAgent | undefined): HttpAgent {
    return agent ?? (secure ? new HttpsAgent() : new HttpAgent());
}

/** The same agent, with each request readied before it goes out. Its sockets stay where they were. */
export function preparedAgentOf(
    agent: HttpAgent,
    prepare: (request: ClientRequest) => void,
): HttpAgent {
    const addRequest = (Reflect.get(agent, 'addRequest') as AddRequest).bind(agent);

    return Object.create(agent, {
        addRequest: {
            value: (request: ClientRequest, options: unknown) => {
                prepare(request);
                addRequest(request, options);
            },
        },
    }) as HttpAgent;
}
