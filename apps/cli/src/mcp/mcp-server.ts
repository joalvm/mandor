import { McpServer } from '@modelcontextprotocol/server';

import { registerConnectionTools } from './connection-tools.js';
import { registerDeleteTool } from './delete-tool.js';
import { registerFolderTools } from './folder-tools.js';
import { registerImportTool } from './import-tool.js';
import { registerItemReadTools } from './item-read-tools.js';
import type { McpContext } from './mcp-context.js';
import { registerMessageTools } from './message-tools.js';
import { registerRequestTools } from './request-tools.js';
import { registerWorkspaceReadTools } from './workspace-read-tools.js';

/** What the agent is told once, when it connects: how the tools fit together. */
const INSTRUCTIONS = `Mandor keeps API collections as files in repos on this machine, and the Mandor apps show them: Request (HTTP and GraphQL requests) and Realtime (WebSocket and Socket.IO messages and connections).
Read before you write: list_workspaces, then list_items, then get_item. Ids are <workspace id>/<path>, as list_items gives them.
Every read and write of an item or connection answers a hash. update_* and delete_items take it as expectedHash and refuse when the file changed since: read again, and decide with what is there now.
Each write is saved in the history of its origin; the app sends it when it syncs, never this server.
A secret variable shows its name, never its value: never ask the person for one.`;

/**
 * The server an agent talks to: one per connection, every tool registered. The tools read the
 * repos again on each call, so the server holds no state of its own between calls.
 */
export function mandorMcpServer(context: McpContext): McpServer {
    const server = new McpServer(
        { name: 'mandor', version: context.io.version },
        { capabilities: { tools: {} }, instructions: INSTRUCTIONS },
    );

    registerWorkspaceReadTools(server, context);
    registerItemReadTools(server, context);
    registerFolderTools(server, context);
    registerRequestTools(server, context);
    registerMessageTools(server, context);
    registerConnectionTools(server, context);
    registerDeleteTool(server, context);
    registerImportTool(server, context);

    return server;
}
