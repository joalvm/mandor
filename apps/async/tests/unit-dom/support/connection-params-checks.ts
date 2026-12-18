import type { RequestLine } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { editorAt } from '@mandor/ui/testing/editors-in';
import {
    nestingOfPairs,
    pairsOfJson,
    readablePairs,
    type PairNesting,
    type WrittenPair,
} from '@mandor/validate';
import { within } from '@testing-library/react';
import { expect } from 'vitest';

import { connectionsStore } from '../../../src/renderer/features/connections/connections-store.js';

/** What the model of a run knows: where the reader is in the dialog, and how the params show. */
export type ConnectionParamsModel = {
    open: boolean;
    section: 'headers' | 'params';
    /** The text of the JSON view the moment the dialog was closed, to find it again on opening. */
    text: string;
    view: 'json' | 'rows';
};

export const NESTINGS: readonly PairNesting[] = ['brackets', 'dots', 'json'];

export function rowsOf(): RequestLine[] {
    return [...(connectionsStore.getState().connections[0]?.params ?? [])];
}

/** The rows switched off, one text each, so two lists of rows can be compared as lists. */
export function disabledOf(rows: readonly RequestLine[]): string[] {
    return rows
        .filter((row) => !row.enabled)
        .map((row) => JSON.stringify([row.key, row.value, row.description ?? '']));
}

function writtenOf(rows: readonly RequestLine[]): WrittenPair[] {
    return rows.map((row) => ({
        description: row.description ?? '',
        enabled: row.enabled,
        key: row.key,
        quoted: row.meta?.type === 'string',
        value: row.value,
    }));
}

function nestingIn(resource: string, rows: readonly RequestLine[]): PairNesting {
    const chosen = shellStore.getState().sections[`${resource} params-nesting`];

    return NESTINGS.find((each) => each === chosen) ?? nestingOfPairs(writtenOf(rows));
}

export function jsonRoot(): HTMLElement {
    const root = document.querySelector<HTMLElement>('[data-part="key-value-json"]');

    if (root === null) {
        throw new Error('the JSON view is not on screen');
    }

    return root;
}

/** The text of the JSON view, read the way the window holds it. */
export async function jsonText(): Promise<string> {
    return (await editorAt(0, jsonRoot())).text();
}

/** The pairs a list of rows sends: key and value of each one that is on and has a name, in order. */
function sentBy(rows: readonly RequestLine[]): string[][] {
    return rows.filter((row) => row.enabled && row.key !== '').map((row) => [row.key, row.value]);
}

/**
 * What every step leaves true while the Params are on screen: the url the connection dials, read
 * the way a server reads it, holds the rows that are on and have a name, once each and in order.
 */
export function expectUrlToSayTheRows(): void {
    const shown = document.querySelector('[data-part="effective-url"] p')?.textContent ?? '';
    const asked = [...new URL(shown).searchParams].map((pair) => [...pair]);

    expect(asked).toEqual(sentBy(rowsOf()));
}

/**
 * What the JSON view owes the rows: a text that reads is the rows that are held, and a text that
 * does not read leaves a line that says so. Nothing in between.
 */
export async function expectJsonToAgree(resource: string): Promise<void> {
    const rows = rowsOf();
    const reading = pairsOfJson(await jsonText(), nestingIn(resource, rows));
    const unread = within(jsonRoot()).queryByRole('status') !== null;

    expect(reading === null).toBe(unread);

    if (reading !== null) {
        expect(reading.pairs).toEqual(readablePairs(writtenOf(rows)));
    }
}
