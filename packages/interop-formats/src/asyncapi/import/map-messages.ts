import type { MessageInterface } from '@asyncapi/parser';
import { type InteropMessage, type InteropPayloadSchema, isRecord } from '@mandor/interop-core';
import type { MessagePayloadType } from '@mandor/schema';

import { CONTENT_TYPES, payloadTypeOfContent } from '../document/content-types.js';
import { stripParserNotes } from '../document/parser-notes.js';
import { unknownKeys } from '../document/unknown-keys.js';

// `$ref` is how the source document pointed at content held elsewhere; the content arrives
// resolved, and where it used to live is addressing, not something the item should keep.
const KNOWN = ['payload', 'name', 'examples', 'headers', 'messageId', '$ref'];

/**
 * The message an operation carries. Its payload schema is registered under the message's own
 * name and the message points at it — that pointer is what the writer of the item turns into
 * the embedded `schema` key, copied whole, once per message that uses it.
 */
export function messageOf(
    message: MessageInterface,
    rawMessage: Record<string, unknown> | undefined,
    fallbackName: string,
    payloadSchemas: Record<string, InteropPayloadSchema>,
): InteropMessage {
    // The model types name() and id() as always-present, but at runtime either can come back
    // empty — a message resolved from `components` has no name, an inline one has no id — so
    // both go through an unknown round-trip before falling back.
    const declaredName: unknown = message.name();
    const declaredId: unknown = message.id();
    const named = typeof declaredName === 'string' ? declaredName : undefined;
    const identified = typeof declaredId === 'string' ? declaredId : undefined;
    const name = named ?? identified ?? fallbackName;
    const payload = message.payload();
    const contentType = message.contentType();
    const type = payloadTypeOfContent(contentType);
    const examples = examplesOf(message, type);

    return {
        name,
        // The sample the document shipped is what the item opens with on the way back: the
        // workspace reads this field as the body, and an absent one would read as an empty one.
        payload: examples[0],
        payloadType: payload === undefined && contentType === undefined ? undefined : type,
        payloadSchema:
            payload === undefined ? undefined : registerSchema(name, payload, payloadSchemas),
        headers: undefined,
        examples,
        extras: rawMessage === undefined ? {} : extrasOf(rawMessage, type),
    };
}

/**
 * What the message carries that no mapping claimed. The content type is claimed when it is the
 * one that says the way the payload is read; any other rides along as it came.
 */
function extrasOf(
    rawMessage: Record<string, unknown>,
    type: MessagePayloadType,
): Record<string, unknown> {
    const extras = unknownKeys(rawMessage, KNOWN);

    return extras['contentType'] === CONTENT_TYPES[type]
        ? Object.fromEntries(Object.entries(extras).filter(([key]) => key !== 'contentType'))
        : extras;
}

function registerSchema(
    name: string,
    payload: { json(): unknown },
    payloadSchemas: Record<string, InteropPayloadSchema>,
): string {
    payloadSchemas[name] = {
        text: JSON.stringify(stripParserNotes(payload.json()), null, 2),
        extras: {},
    };

    return name;
}

/** A sample as the text of the payload it is: a JSON one is written out, any other is its string. */
const TEXTS_OF_SAMPLES: Readonly<Record<MessagePayloadType, (sample: unknown) => string>> = {
    json: (sample) => JSON.stringify(sample),
    text: textOfSample,
    binary: textOfSample,
};

function textOfSample(sample: unknown): string {
    return typeof sample === 'string' ? sample : JSON.stringify(sample);
}

function examplesOf(message: MessageInterface, type: MessagePayloadType): string[] {
    return message.examples().map((example) => {
        const written = stripParserNotes(example.json());
        const sample = isRecord(written) && 'payload' in written ? written['payload'] : written;

        return TEXTS_OF_SAMPLES[type](sample);
    });
}
