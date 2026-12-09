import {
    authConfigSchema,
    type CollectionItem,
    parseRequestItem,
    REQUEST_BODY_TYPES,
    REQUEST_ITEM_KIND,
    requestItemBody,
    requestItemSchema,
    requestScriptsSchema,
} from '@mandor/schema';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { assertKind, createItem, updateItem } from './item-writes.js';
import { LINES } from './line-schema.js';
import type { McpContext } from './mcp-context.js';
import { jsonResult } from './tool-result.js';
import { validated } from './validated.js';

/**
 * What a request may say, every field optional: a create starts from a blank request, an update
 * changes only what it names and keeps the rest. A list sent is the whole list.
 */
const REQUEST_FIELDS = {
    method: z.string().optional().describe('GET when a new request names none.'),
    url: z.string().optional().describe('May hold variables: {{baseUrl}}/orders/{id}.'),
    query: LINES,
    headers: LINES,
    pathParams: LINES.describe('The value of each {name} in the path of the url.'),
    body: z
        .object({ type: z.enum(REQUEST_BODY_TYPES) })
        .loose()
        .optional()
        .describe(
            'json, text, xml: {type, content}. urlencoded, form: {type, fields: [{key, value}]}. graphql: {type, query, variables}. binary: {type, file} (a path in the repo). none: {type}.',
        ),
    auth: authConfigSchema
        .optional()
        .describe(
            'Absent inherits from the folders and the workspace; {inherit: true} goes back to that.',
        ),
    scripts: requestScriptsSchema
        .optional()
        .describe(
            'JavaScript run before the request and on its response. Mandor runs a script only once the person approves it.',
        ),
    description: z.string().optional().describe('What the request is for, in markdown.'),
    tags: z
        .array(z.string())
        .optional()
        .describe('Labels a run that filters by tags picks the request by.'),
};

const CREATE_INPUT = z.object({
    parent: z.string().describe('The id of the collection or folder it goes in.'),
    name: z.string(),
    ...REQUEST_FIELDS,
});

const UPDATE_INPUT = z.object({
    id: z.string(),
    expectedHash: z.string().describe('The hash get_item or the last write answered.'),
    name: z.string().optional(),
    ...REQUEST_FIELDS,
});

type RequestFields = Omit<z.infer<typeof UPDATE_INPUT>, 'id' | 'expectedHash'>;

/** The item a request makes, checked whole as the app checks its files. */
function requestItem({ tags, ...fields }: RequestFields, base: CollectionItem): CollectionItem {
    const request = validated(requestItemSchema, fields, 'request');

    return {
        ...base,
        kind: REQUEST_ITEM_KIND,
        name: request.name,
        tags: tags ?? base.tags,
        body: requestItemBody(request),
    };
}

const BLANK: CollectionItem = { kind: REQUEST_ITEM_KIND, name: '', tags: [], body: {} };

/** The tools that write the requests of Mandor Request. */
export function registerRequestTools(server: McpServer, context: McpContext): void {
    server.registerTool(
        'create_request',
        {
            title: 'Create a request',
            description:
                'An HTTP or GraphQL request in a collection or folder of a Request workspace. Answers its id and hash.',
            inputSchema: CREATE_INPUT,
            annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
        },
        async ({ parent, ...fields }) =>
            jsonResult(
                await createItem(context, {
                    app: 'request',
                    parent,
                    item: requestItem(fields, BLANK),
                }),
            ),
    );
    server.registerTool(
        'update_request',
        {
            title: 'Update a request',
            description:
                'Changes only the fields sent and keeps the rest. Refused if the request changed since you read it: get_item again, and retry with the new hash.',
            inputSchema: UPDATE_INPUT,
            annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
        },
        async ({ id, expectedHash, ...patch }) =>
            jsonResult(
                await updateItem(context, {
                    app: 'request',
                    id,
                    expectedHash,
                    change: (item) => {
                        assertKind(item, REQUEST_ITEM_KIND, id);

                        return requestItem({ ...parseRequestItem(item), ...patch }, item);
                    },
                }),
            ),
    );
}
