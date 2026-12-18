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
import { screen, within } from '@testing-library/react';
import { expect } from 'vitest';

import { splitUrlOf } from '../../../src/renderer/features/requests/lib/url-query.js';
import { requestsStore } from '../../../src/renderer/features/requests/requests-store.js';

/** What the model of a run knows: where the person is, and in which view of the params. */
export type ParamsModel = { section: 'headers' | 'params'; view: 'json' | 'rows' };

export const NESTINGS: readonly PairNesting[] = ['brackets', 'dots', 'json'];

export function rowsOf(resource: string): RequestLine[] {
    return [...(requestsStore.getState().requests[resource]?.query ?? [])];
}

function urlOf(resource: string): string {
    return requestsStore.getState().requests[resource]?.url ?? '';
}

export function bar(): HTMLElement {
    return screen.getByRole('textbox', { name: 'URL' });
}

/** The rows switched off, one text each, so two requests can be compared as lists. */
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

/** The pairs a list of rows sends: key and value of each one that is on, in order. */
function sentBy(rows: readonly RequestLine[]): string[][] {
    return rows.filter((row) => row.enabled).map((row) => [row.key, row.value]);
}

/**
 * What every step leaves true: the bar says the url and the pairs that go out. The bar may hold
 * a separator the person has just typed and nothing after it, so it is read the way the window
 * reads it, and what it says is what the request holds.
 */
export function expectBarToSayTheRows(resource: string): void {
    const rows = rowsOf(resource);
    const said = splitUrlOf(bar().textContent, rows);

    expect(said.url).toBe(urlOf(resource));
    expect(sentBy(said.query)).toEqual(sentBy(rows));
}

/**
 * What the JSON view owes the rows: a text that reads is the rows that are held, and a text that
 * does not read leaves a line that says so. Nothing in between.
 */
export async function expectJsonToAgree(model: ParamsModel, resource: string): Promise<void> {
    if (model.section !== 'params' || model.view !== 'json') {
        return;
    }

    const rows = rowsOf(resource);
    const reading = pairsOfJson(await jsonText(), nestingIn(resource, rows));
    const unread = within(jsonRoot()).queryByRole('status') !== null;

    expect(reading === null).toBe(unread);

    if (reading !== null) {
        expect(reading.pairs).toEqual(readablePairs(writtenOf(rows)));
    }
}
