import { EditorRail } from '@mandor/ui';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PayloadTypePalette } from '../../../src/renderer/editor/PayloadTypePalette.js';
import { AppProviders } from '../support/app-providers.js';

afterEach(cleanup);

const NAMES = { binary: 'Binary', json: 'JSON', text: 'Text' } as const;

function draw(onValueChange = vi.fn()): void {
    render(
        <EditorRail label="Actions">
            <PayloadTypePalette
                label="Payload type"
                names={NAMES}
                onValueChange={onValueChange}
                payloadType="text"
            />
        </EditorRail>,
        { wrapper: AppProviders },
    );
}

describe('the PayloadTypePalette of a rail', () => {
    it('is one button named by the choice, showing the glyph of the type chosen', () => {
        draw();

        const button = screen.getByRole('button', { name: 'Payload type' });

        expect(button).toHaveAttribute('data-icon', 'text');
    });

    it('lists json, text and bytes, with the type chosen checked', async () => {
        draw();

        fireEvent.keyDown(screen.getByRole('button', { name: 'Payload type' }), { key: 'Enter' });

        const menu = await screen.findByRole('menu');
        const options = within(menu).getAllByRole('menuitemradio');

        expect(options.map((option) => option.textContent)).toEqual(['JSON', 'Text', 'Binary']);
        expect(within(menu).getByRole('menuitemradio', { name: 'Text' })).toHaveAttribute(
            'aria-checked',
            'true',
        );
    });

    it('tells the type that was picked', async () => {
        const onValueChange = vi.fn();

        draw(onValueChange);
        fireEvent.keyDown(screen.getByRole('button', { name: 'Payload type' }), { key: 'Enter' });
        fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Binary' }));

        expect(onValueChange).toHaveBeenCalledExactlyOnceWith('binary');
    });
});
