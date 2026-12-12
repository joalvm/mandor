import { MessagesProvider } from '@mandor/i18n';
import { TooltipProvider } from '@mandor/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TransportSelect } from '../../../../src/renderer/features/connections/components/panel/TransportSelect.js';

afterEach(cleanup);

function draw(value: 'graphql' | 'socketio' | 'websocket', onChange = vi.fn()) {
    render(
        <MessagesProvider preferences={{ language: 'en' }}>
            <TooltipProvider>
                <TransportSelect onChange={onChange} value={value} />
            </TooltipProvider>
        </MessagesProvider>,
    );

    return onChange;
}

function openList(name: string): void {
    fireEvent.pointerDown(screen.getByRole('button', { name }), { button: 0, ctrlKey: false });
}

describe('the transport of the bar', () => {
    it('says the transport the connection speaks, by its name', () => {
        draw('graphql');

        expect(screen.getByRole('button', { name: 'Transport GraphQL' })).toBeVisible();
    });

    it('offers the three transports, whichever one is in use', () => {
        draw('socketio');
        openList('Transport Socket.IO');

        expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
            'WebSocket',
            'Socket.IO',
            'GraphQL',
        ]);
    });

    it('hands over the transport that was chosen', () => {
        const onChange = draw('websocket');

        openList('Transport WebSocket');
        fireEvent.click(screen.getByRole('menuitem', { name: 'GraphQL' }));

        expect(onChange).toHaveBeenCalledWith('graphql');
    });
});
