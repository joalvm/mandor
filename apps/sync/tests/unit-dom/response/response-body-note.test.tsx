import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    ResponseBodyNote,
    type ResponseBodyProgress,
} from '../../../src/renderer/response/ResponseBodyNote.js';
import { AppProviders } from '../support/app-providers.js';

afterEach(cleanup);

function draw(progress: Partial<ResponseBodyProgress> = {}, onLoadMore = vi.fn()): void {
    render(
        <ResponseBodyNote
            onLoadMore={onLoadMore}
            progress={{ laidOut: true, loaded: 10, total: 10, ...progress }}
        />,
        { wrapper: AppProviders },
    );
}

function note(): Element | null {
    return document.querySelector('[data-part="response-body-note"]');
}

describe('the note at the foot of a body (ResponseBodyNote)', () => {
    it('is not there when the body is whole and laid out', () => {
        draw();

        expect(note()).toBeNull();
    });

    it('says how much is in and asks for more only while the body is partial', () => {
        const onLoadMore = vi.fn();

        draw({ loaded: 262_144, total: 3_145_728 }, onLoadMore);
        fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

        expect(onLoadMore).toHaveBeenCalledTimes(1);
        expect(note()).toHaveTextContent('of');
        expect(note()).not.toHaveTextContent(/too large/i);
    });

    it('says when the body was too big to lay out, with nothing more to load', () => {
        draw({ laidOut: false });

        expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
        expect(note()).toHaveTextContent(/too large/i);
    });

    it('says both when a body is partial and was too big to lay out', () => {
        draw({ laidOut: false, loaded: 100, total: 40_000_000 });

        expect(note()).toHaveTextContent(/of/);
        expect(note()).toHaveTextContent(/too large/i);
        expect(screen.getByRole('button', { name: 'Load more' })).toBeVisible();
    });
});
