import { z } from 'zod';

import { authConfigSchema } from '../auth/auth-config-schema.js';
import { connectionAsWrittenSchema } from '../connection/connection-schema.js';
import { docNameSchema } from '../doc/doc-name-schema.js';
import { environmentSchema } from '../environment/environment-schema.js';
import { plainVariableSchema } from '../environment/plain-variable-schema.js';
import { variableSchema } from '../environment/variable-schema.js';
import { entityNameSchema } from '../fields/entity-name-schema.js';
import { MESSAGE_ITEM_KIND } from '../message/message-item-kind.js';
import { messageItemSchema } from '../message/message-item-schema.js';
import { OPERATION_ITEM_KIND } from '../operation/operation-item-kind.js';
import { operationItemSchema } from '../operation/operation-item-schema.js';
import { GRAPHQL_REQUEST_ITEM_KIND } from '../request/graphql-request-item-kind.js';
import { graphqlRequestItemFields } from '../request/graphql-request-item-schema.js';
import { REQUEST_ITEM_KIND } from '../request/request-item-kind.js';
import {
    requestExampleOverridesSchema,
    requestExampleSchema,
    requestItemFields,
    requestLineSchema,
    requestSettingsFieldsSchema,
} from '../request/request-item-schema.js';
import { savedGraphqlSchemaSchema } from '../saved-graphql-schema/saved-graphql-schema.js';
import { requestScriptsSchema } from '../script/own-scripts-schema.js';
import { BUNDLE_FORMAT } from './bundle-format.js';

/** An item of one kind: the envelope of the collection, and the body that kind keeps in a file. */
function itemOf<Kind extends string, Body extends z.ZodType>(kind: Kind, body: Body) {
    return z.object({
        kind: z.literal(kind),
        name: entityNameSchema,
        tags: z.array(entityNameSchema).default([]),
        body,
    });
}

/**
 * The settings of a request and of its examples as a file writes them. The disk reads the old
 * block of default settings as a request that keeps none, which rewrites a value that is valid
 * either way; here the value stays as it is.
 */
const writtenSettings = {
    settings: requestSettingsFieldsSchema.default({}),
    examples: z
        .array(
            requestExampleSchema.extend({
                request: requestExampleOverridesSchema
                    .extend({ settings: requestSettingsFieldsSchema.optional() })
                    .optional(),
            }),
        )
        .default([]),
};

/**
 * The kinds of item each app opens, each with the schema its body is read with on the disk. The
 * name travels in the envelope, so the body does not carry it.
 */
const syncItemSchema = z.discriminatedUnion('kind', [
    itemOf(REQUEST_ITEM_KIND, requestItemFields.omit({ name: true }).extend(writtenSettings)),
    itemOf(
        GRAPHQL_REQUEST_ITEM_KIND,
        graphqlRequestItemFields.omit({ name: true }).extend(writtenSettings),
    ),
]);

const asyncItemSchema = z.discriminatedUnion('kind', [
    itemOf(MESSAGE_ITEM_KIND, messageItemSchema.omit({ name: true })),
    itemOf(OPERATION_ITEM_KIND, operationItemSchema.omit({ name: true })),
]);

/** What a collection or a folder declares of itself, before what hangs from it. */
const folderFields = z.object({
    name: entityNameSchema,
    description: z.string().optional(),
    variables: z.array(plainVariableSchema).default([]),
    auth: authConfigSchema.optional(),
    headers: z.array(requestLineSchema).default([]),
    scripts: requestScriptsSchema.optional(),
    /** How folders and items mix, when a folder comes after an item. */
    sequence: z.array(z.enum(['folder', 'item'])).optional(),
});

type Folder<Item> = z.output<typeof folderFields> & { items: Item[]; folders: Folder<Item>[] };

type FolderInput<Item> = z.input<typeof folderFields> & {
    items?: Item[] | undefined;
    folders?: FolderInput<Item>[] | undefined;
};

/** A collection or a folder of one app: its items of that app, and the folders inside at any depth. */
function folderSchemaOf<Item extends z.ZodType>(
    item: Item,
): z.ZodType<Folder<z.output<Item>>, FolderInput<z.input<Item>>> {
    const folder: z.ZodType<Folder<z.output<Item>>, FolderInput<z.input<Item>>> = z.lazy(() =>
        folderFields.extend({
            items: z.array(item).default([]),
            folders: z.array(folder).default([]),
        }),
    );

    return folder;
}

/** What both apps write alike: the workspace, its environments, globals, notes and GraphQL schemas. */
const sharedFields = {
    mandor: z.literal('workspace'),
    formatVersion: z.literal(BUNDLE_FORMAT),
    workspace: z.object({
        name: entityNameSchema,
        auth: authConfigSchema.optional(),
        variables: z.array(plainVariableSchema).default([]),
    }),
    environments: z.array(environmentSchema).default([]),
    globals: z.array(variableSchema).default([]),
    docs: z
        .array(z.object({ name: docNameSchema, title: z.string().optional(), text: z.string() }))
        .default([]),
    graphqlSchemas: z.array(savedGraphqlSchemaSchema).default([]),
};

const syncDocumentSchema = z.object({
    ...sharedFields,
    app: z.literal('sync'),
    collections: z.array(folderSchemaOf(syncItemSchema)).default([]),
});

const asyncDocumentSchema = z.object({
    ...sharedFields,
    app: z.literal('async'),
    collections: z.array(folderSchemaOf(asyncItemSchema)).default([]),
    connections: z.array(connectionAsWrittenSchema).default([]),
});

/**
 * The workspace file of the current format, as someone who writes one has to meet it. Each app has
 * its own: the kinds of item it opens, the body of each as the disk reads it, and, only in
 * Realtime, its connections. A key it does not know is ignored, so a file of a later release of
 * the same format still reads; a value of another type, or an item of a kind the app does not
 * open, is an error. It checks the shape and changes none of it, and what a key may leave out
 * keeps its default.
 */
export const workspaceDocumentSchema = z.discriminatedUnion('app', [
    syncDocumentSchema,
    asyncDocumentSchema,
]);

/** What a person or a program writes: every key that has a default may be left out. */
export type WorkspaceDocumentInput = z.input<typeof workspaceDocumentSchema>;
