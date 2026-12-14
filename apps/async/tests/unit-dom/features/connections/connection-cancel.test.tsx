import { shellStore } from '@mandor/shell';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asyncBridge } from '../../../../src/renderer/app/async-bridge.js';
import { connectionsStore } from '../../../../src/renderer/features/connections/index.js';
import { mountConnectionPanel } from './support/mount-connection-panel.js';

beforeEach(() => {
    connectionsStore.getState().reset();
    shellStore.getState().reset();
    mountConnectionPanel('websocket');
});

afterEach(() => {
    // The window goes first: resetting a store under a mounted panel is an update outside act.
    cleanup();
    vi.restoreAllMocks();
    connectionsStore.getState().reset();
    shellStore.getState().reset();
});

/** A button that spins and cannot be pressed is a lock: while it dials, the way out is pressable. */
describe('the toggle of a connection that is dialling', () => {
    it.each(['connecting', 'reconnecting'] as const)(
        'says Cancel while the connection is %s, and closes it',
        (state) => {
            const close = vi.spyOn(asyncBridge.ws, 'close');

            act(() => {
                connectionsStore.getState().setConnectionState('alpha', state);
            });

            const cancel = screen.getByRole('button', { name: 'Cancel' });

            expect(cancel).toBeEnabled();
            expect(screen.queryByRole('button', { name: 'Connect' })).toBeNull();
            expect(screen.queryByRole('button', { name: 'Disconnect' })).toBeNull();

            fireEvent.click(cancel);

            expect(close).toHaveBeenCalledWith({ connectionId: 'alpha' });
        },
    );

    /** Only the close itself is waited for: the socket is going, and a second press has no use. */
    it('waits, busy, while the socket finishes closing', () => {
        act(() => {
            connectionsStore.getState().setConnectionState('alpha', 'closing');
        });

        const waiting = screen.getByRole('button', { name: 'Connect' });

        expect(waiting).toBeDisabled();
        expect(waiting).toHaveAttribute('aria-busy', 'true');
    });

    it('says Disconnect once the socket is open', () => {
        act(() => {
            connectionsStore.getState().setConnectionState('alpha', 'open');
        });

        expect(screen.getByRole('button', { name: 'Disconnect' })).toBeEnabled();
        expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    });
});
