import { serveStdio } from '@modelcontextprotocol/server/stdio';

import type { CliIo } from '../cli/cli-io.js';
import { EXIT_CODE } from '../cli/exit-code.js';
import { MCP_USAGE } from '../cli/usage.js';
import { knownRepos } from '../repos/known-repos.js';
import type { McpContext } from './mcp-context.js';
import { mcpOptions } from './mcp-options.js';
import { mandorMcpServer } from './mcp-server.js';

/**
 * Serves until the agent closes its end, or the first Ctrl+C. The entry owns the wire and closes
 * it when the connection ends; whoever waits here hears it through the close it set.
 */
function served(context: McpContext): Promise<void> {
    const { io } = context;
    const wire = io.mcpWire();
    const handle = serveStdio(() => mandorMcpServer(context), {
        transport: wire,
        onerror: (error) => {
            io.err.write(`mcp: ${error.message}\n`);
        },
    });

    return new Promise((resolve) => {
        const closing = wire.onclose;

        wire.onclose = () => {
            closing?.();
            resolve();
        };

        io.signal.addEventListener(
            'abort',
            () => {
                void handle.close();
            },
            { once: true },
        );
    });
}

/**
 * `mandor mcp`: the workspaces of this machine, served to an agent over stdio. The repos are
 * checked before serving, so a server started wrong says why at once and not at the first call.
 * Stdout belongs to the protocol: what the server tells a person goes to stderr.
 */
export async function mcpCommand(io: CliIo, args: readonly string[]): Promise<number> {
    const options = mcpOptions(args);
    const context = { io, repos: options.repos, origin: options.origin, allow: options.allow };

    if (options.help) {
        io.out.write(MCP_USAGE);

        return EXIT_CODE.passed;
    }

    await knownRepos({
        appData: io.appData,
        apps: ['request', 'realtime'],
        repos: options.repos,
        origin: options.origin,
    });
    await served(context);

    return EXIT_CODE.passed;
}
