import { MessagesProvider } from '@mandor/i18n';
import type { RequestLine } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { TooltipProvider } from '@mandor/ui';
import { editorAt, settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { KeyValueJson } from '../src/components/key-value-json/KeyValueJson.js';
import { KeyValueJsonFrame } from '../src/components/key-value-json/KeyValueJsonFrame.js';
import { keyValueDraftsStore } from '../src/key-value-drafts-store.js';

const LINES: readonly RequestLine[] = [{ enabled: true, key: 'room', value: '1' }];

function draw(onClose: () => void = () => undefined): void {
    render(
        <MessagesProvider preferences={{ language: 'es' }}>
            <TooltipProvider>
                <KeyValueJson
                    environment={undefined}
                    lines={LINES}
                    onClose={onClose}
                    onLinesChange={() => undefined}
                    onVariablesChange={() => undefined}
                    resource="mandor://local/events/item/one"
                    table="params"
                    title="Params"
                >
                    <KeyValueJsonFrame />
                </KeyValueJson>
            </TooltipProvider>
        </MessagesProvider>,
    );
}

afterEach(async () => {
    await settleEditorRuntime();
    cleanup();
    shellStore.getState().reset();
    keyValueDraftsStore.setState(keyValueDraftsStore.getInitialState(), true);
});

describe('the frame of the JSON view', () => {
    it('puts the text of the rows with the bar of its actions beside it', async () => {
        draw();

        expect((await editorAt(0)).text()).toBe('{\n    "room": 1\n}');
        expect(screen.getByRole('toolbar', { name: 'Acciones del editor' })).toBeVisible();
    });

    it('leaves the view from its bar, back to the table', async () => {
        const onClose = vi.fn();

        draw(onClose);
        await editorAt(0);
        fireEvent.click(screen.getByRole('button', { name: 'Ver como tabla' }));

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
