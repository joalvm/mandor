import { ROOT_GROUP_ID } from '@mandor/ipc';
import { dropOriginState, shellStore } from '@mandor/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { keyValueDraftsStore, type KeyValueDraft } from '../src/key-value-drafts-store.js';

const ONE = 'mandor://local/events/item/one';
const TWO = 'mandor://local/events/item/two';

function draftOf(text: string): KeyValueDraft {
    return { gone: [], nested: false, pairs: [], text, unread: false };
}

function open(resource: string): void {
    shellStore.getState().openTab(ROOT_GROUP_ID, { id: resource, kind: 'item', resource });
}

afterEach(() => {
    shellStore.getState().reset();
    keyValueDraftsStore.setState(keyValueDraftsStore.getInitialState(), true);
});

describe('the texts of the JSON view that wait for their rows', () => {
    it('keeps a text by resource and by table, each on its own', () => {
        const { keep } = keyValueDraftsStore.getState();

        keep(ONE, 'params', draftOf('uno'));
        keep(ONE, 'urlencoded', draftOf('dos'));
        keep(TWO, 'params', draftOf('tres'));

        const { drafts } = keyValueDraftsStore.getState();

        expect(drafts[ONE]?.['params']?.text).toBe('uno');
        expect(drafts[ONE]?.['urlencoded']?.text).toBe('dos');
        expect(drafts[TWO]?.['params']?.text).toBe('tres');
    });

    it('replaces the text a table had and leaves its neighbours alone', () => {
        const { keep } = keyValueDraftsStore.getState();

        keep(ONE, 'params', draftOf('uno'));
        keep(ONE, 'urlencoded', draftOf('dos'));
        keep(ONE, 'params', draftOf('otro'));

        const { drafts } = keyValueDraftsStore.getState();

        expect(drafts[ONE]?.['params']?.text).toBe('otro');
        expect(drafts[ONE]?.['urlencoded']?.text).toBe('dos');
    });

    it('lets go of the texts of a resource when its last tab closes, and of no other', () => {
        open(ONE);
        open(TWO);
        keyValueDraftsStore.getState().keep(ONE, 'params', draftOf('uno'));
        keyValueDraftsStore.getState().keep(TWO, 'params', draftOf('dos'));

        shellStore.getState().closeTab(ROOT_GROUP_ID, ONE);

        const { drafts } = keyValueDraftsStore.getState();

        expect(drafts[ONE]).toBeUndefined();
        expect(drafts[TWO]?.['params']?.text).toBe('dos');
    });

    it('keeps the texts of a resource nobody ever opened while the window changes around it', () => {
        keyValueDraftsStore.getState().keep(ONE, 'params', draftOf('uno'));
        open(TWO);
        shellStore.getState().closeTab(ROOT_GROUP_ID, TWO);

        expect(keyValueDraftsStore.getState().drafts[ONE]?.['params']?.text).toBe('uno');
    });

    it('keeps the text while a second tab still looks at the resource', () => {
        shellStore.getState().openTab(ROOT_GROUP_ID, { id: 'a', kind: 'item', resource: ONE });
        shellStore.getState().openTab(ROOT_GROUP_ID, { id: 'b', kind: 'item', resource: ONE });
        keyValueDraftsStore.getState().keep(ONE, 'params', draftOf('uno'));

        shellStore.getState().closeTab(ROOT_GROUP_ID, 'a');

        expect(keyValueDraftsStore.getState().drafts[ONE]?.['params']?.text).toBe('uno');
    });

    it('is emptied with the origin it was written in', () => {
        keyValueDraftsStore.getState().keep(ONE, 'params', draftOf('uno'));

        dropOriginState();

        expect(keyValueDraftsStore.getState().drafts).toEqual({});
    });
});
