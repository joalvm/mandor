import {
    type CollectionItem,
    MESSAGE_ITEM_KIND,
    MESSAGE_PAYLOAD_TYPES,
    messageItemBody,
    messageItemSchema,
    parseMessageItem,
} from '@mandor/schema';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { assertKind, createItem, updateItem } from './item-writes.js';
import type { McpContext } from './mcp-context.js';
import { jsonResult } from './tool-result.js';
import { validated } from './validated.js';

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

type MessageFields = Omit<z.infer<typeof UPDATE_INPUT>, 'id' | 'expectedHash'>;

/** The item a message makes, checked whole as the app checks its files. */
function messageItem({ tags, ...fields }: MessageFields, base: CollectionItem): CollectionItem {
    const message = validated(messageItemSchema, fields, 'message');

    return {
        ...base,
        kind: MESSAGE_ITEM_KIND,
        name: message.name,
        tags: tags ?? base.tags,
        body: messageItemBody(message),
    };
}

const BLANK: CollectionItem = { kind: MESSAGE_ITEM_KIND, name: '', tags: [], body: {} };

/** The tools that write the messages of Mandor Realtime. */
export function registerMessageTools(server: McpServer, context: McpContext): void {
    server.registerTool(
        'create_message',
        {
            title: 'Create a message',
            description:
                'A reusable message in a collection or folder of a Realtime workspace. Answers its id and hash.',
            inputSchema: CREATE_INPUT,
            annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
        },
        async ({ parent, ...fields }) =>
            jsonResult(
                await createItem(context, {
                    app: 'realtime',
                    parent,
                    item: messageItem(fields, BLANK),
                }),
            ),
    );
    server.registerTool(
        'update_message',
        {
            title: 'Update a message',
            description:
                'Changes only the fields sent and keeps the rest. Refused if the message changed since you read it: get_item again, and retry with the new hash.',
            inputSchema: UPDATE_INPUT,
            annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
        },
        async ({ id, expectedHash, ...patch }) =>
            jsonResult(
                await updateItem(context, {
                    app: 'realtime',
                    id,
                    expectedHash,
                    change: (item) => {
                        assertKind(item, MESSAGE_ITEM_KIND, id);

                        return messageItem({ ...parseMessageItem(item), ...patch }, item);
                    },
                }),
            ),
    );
}
