import { z } from 'zod';

import { MESSAGE_ITEM_KIND } from '../message/message-item-kind.js';
import { messageItemSchema } from '../message/message-item-schema.js';
import { OPERATION_ITEM_KIND } from '../operation/operation-item-kind.js';
import { operationItemSchema } from '../operation/operation-item-schema.js';
import { GRAPHQL_REQUEST_ITEM_KIND } from '../request/graphql-request-item-kind.js';
import { graphqlRequestItemFields } from '../request/graphql-request-item-schema.js';
import { currentItemOf } from '../request/legacy-graphql-body.js';
import { REQUEST_ITEM_KIND } from '../request/request-item-kind.js';
import {
    requestBodySchema,
    requestExampleOverridesSchema,
    requestExampleSchema,
    requestItemFields,
    requestSettingsFieldsSchema,
} from '../request/request-item-schema.js';

/**
 * The settings of a request and of its examples as a file writes them, the body an example
 * changes read with `body`. The disk reads the old block of default settings as a request that
 * keeps none, which rewrites a value that is valid either way; here the value stays as it is.
 */
export function writtenSettingsWith<Body extends z.ZodType>(body: Body) {
    return {
        settings: requestSettingsFieldsSchema.default({}),
        examples: z
            .array(
                requestExampleSchema.extend({
                    request: requestExampleOverridesSchema
                        .extend({
                            settings: requestSettingsFieldsSchema.optional(),
                            body: body.optional(),
                        })
                        .optional(),
                }),
            )
            .default([]),
    };
}

const writtenSettings = writtenSettingsWith(requestBodySchema);

/**
 * The body each kind of item keeps in a file, as the disk reads it. The name travels in the
 * envelope, so the body does not carry it. It checks the shape and changes none of it.
 */
export const itemBodySchemas = {
    [REQUEST_ITEM_KIND]: requestItemFields.omit({ name: true }).extend(writtenSettings),
    [GRAPHQL_REQUEST_ITEM_KIND]: graphqlRequestItemFields
        .omit({ name: true })
        .extend(writtenSettings),
    [MESSAGE_ITEM_KIND]: messageItemSchema.omit({ name: true }),
    [OPERATION_ITEM_KIND]: operationItemSchema.omit({ name: true }),
};

/** A map, so a kind named like a property of an object is a kind nobody opens. */
const SCHEMA_OF_KIND = new Map<string, z.ZodType>(Object.entries(itemBodySchemas));

/** The first thing wrong with an item: the keys down to it from the item, and what it is. */
type ItemBodyIssue = { path: PropertyKey[]; message: string };

/**
 * The first thing wrong with the body of an item of a kind, with the keys down to it from the
 * item, or undefined when the body is one of its kind. The body is read as the disk reads it, so
 * a request of HTTP that an older release wrote with a GraphQL body is a body of the kind it
 * becomes. A kind no app opens has no body to be right.
 */
export function itemBodyIssue(
    kind: string,
    body: Record<string, unknown>,
): ItemBodyIssue | undefined {
    const current = currentItemOf(kind, body);
    const schema = SCHEMA_OF_KIND.get(current.kind);

    if (schema === undefined) {
        return { path: ['kind'], message: `"${kind}" is not a kind of item any app opens` };
    }

    const issue = schema.safeParse(current.fields).error?.issues[0];

    return issue === undefined
        ? undefined
        : { path: ['body', ...issue.path], message: issue.message };
}

/** Why a body is not one of its kind, said with the path of the field, or undefined when it is. */
export function itemBodyProblem(kind: string, body: Record<string, unknown>): string | undefined {
    const issue = itemBodyIssue(kind, body);

    return issue === undefined
        ? undefined
        : `${issue.path.map(String).join('.')}: ${issue.message}`;
}
