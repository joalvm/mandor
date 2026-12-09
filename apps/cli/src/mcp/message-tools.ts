import {
    MESSAGE_ITEM_KIND,
    MESSAGE_PAYLOAD_TYPES,
    type MessageItem,
    messageItemBody,
    messageItemSchema,
    parseMessageItem,
} from '@mandor/schema';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { createOfKind, updateOfKind, type WrittenKind } from './item-writes.js';
import type { McpContext } from './mcp-context.js';
import { jsonResult } from './tool-result.js';
import { TOOL_HINTS } from './tool-hints.js';

/**
 * What a message may say, every field optional: a create starts from a blank message, an update
 * changes only what it names. A message has no destination: the connection open sends it.
 */
const MESSAGE_FIELDS = {
    channel: z
        .string()
        .optional()
        .describe('The Socket.IO event, or the channel of the transport. May hold {{variables}}.'),
    payload: z.string().optional().describe('What is sent, as written. May hold {{variables}}.'),
    payloadType: z
        .enum(MESSAGE_PAYLOAD_TYPES)
        .optional()
        .describe('json when a new message names none.'),
    schema: z.string().optional().describe('The JSON Schema the payload promises, as text.'),
    description: z.string().optional().describe('What the message is for, in markdown.'),
    tags: z.array(z.string()).optional(),
};

const CREATE_INPUT = z.object({
    parent: z.string().describe('The id of the collection or folder it goes in.'),
    name: z.string(),
    ...MESSAGE_FIELDS,
});

const UPDATE_INPUT = z.object({
    id: z.string(),
    expectedHash: z.string().describe('The hash get_item or the last write answered.'),
    name: z.string().optional(),
    ...MESSAGE_FIELDS,
});

/** A message as the tools write it: checked and stored as the app keeps its files. */
const MESSAGE: WrittenKind<MessageItem> = {
    app: 'realtime',
    kind: MESSAGE_ITEM_KIND,
    schema: messageItemSchema,
    parse: parseMessageItem,
    bodyOf: messageItemBody,
};

/** The tools that write the messages of Mandor Realtime. */
export function registerMessageTools(server: McpServer, context: McpContext): void {
    server.registerTool(
        'create_message',
        {
            title: 'Create a message',
            description:
                'A reusable message in a collection or folder of a Realtime workspace. Answers its id and hash.',
            inputSchema: CREATE_INPUT,
            annotations: TOOL_HINTS.write,
        },
        async (input) => jsonResult(await createOfKind(context, MESSAGE, input)),
    );
    server.registerTool(
        'update_message',
        {
            title: 'Update a message',
            description:
                'Changes only the fields sent and keeps the rest. Refused if the message changed since you read it: get_item again, and retry with the new hash.',
            inputSchema: UPDATE_INPUT,
            annotations: TOOL_HINTS.write,
        },
        async (input) => jsonResult(await updateOfKind(context, MESSAGE, input)),
    );
}
