import { parseWith } from '../format/parse-with.js';
import { sendableItemSchema, type SendableItem, type SendableKind } from './sendable-item.js';

export type CreateSendableItemInput = {
    kind: SendableKind;
    name: string;
};

/** Makes a sendable item of a kind with nothing but a name: the rest is what nobody wrote yet. */
export function createSendableItem(input: CreateSendableItemInput): SendableItem {
    return parseWith(sendableItemSchema, input);
}
