import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MessageToolbar } from '../../../../../../src/renderer/features/messages/components/panel/MessageToolbar.js';

import { AppProviders } from '../../../../support/app-providers.js';

function draw(props: Partial<Parameters<typeof MessageToolbar>[0]> = {}) {
    const handlers = { onChannelChange: vi.fn() };

    render(<MessageToolbar channel="pedidos.creado" {...handlers} {...props} />, {
        wrapper: AppProviders,
    });

    return handlers;
}

afterEach(cleanup);

describe('the toolbar of a message', () => {
    it('shows the channel the message goes out on', () => {
        draw();

        expect(screen.getByRole('textbox', { name: 'Channel' })).toHaveTextContent(
            'pedidos.creado',
        );
    });

    it('hands out the channel as it is typed', () => {
        const { onChannelChange } = draw();
        const field = screen.getByRole('textbox', { name: 'Channel' });

        field.textContent = 'pedidos.pagado';
        fireEvent.input(field);

        expect(onChannelChange).toHaveBeenCalledWith('pedidos.pagado');
    });

    /** How the payload is read and the send sit in the rail of the editor, beside the text. */
    it('holds neither the payload type nor the send', () => {
        draw();

        expect(screen.queryByRole('combobox', { name: 'Payload type' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    });
});
