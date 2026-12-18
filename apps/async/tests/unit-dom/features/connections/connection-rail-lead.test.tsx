import { EditorRail } from '@mandor/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConnectionRailLead } from '../../../../src/renderer/features/connections/components/strip/ConnectionRailLead.js';
import { AppProviders } from '../../support/app-providers.js';

afterEach(cleanup);

function draw(
    transport: 'graphql' | 'socketio' | 'websocket',
    over: { expectAckEnabled?: boolean; onExpectAckChange?: () => void; onSend?: () => void } = {},
): void {
    render(
        <EditorRail label="Editor actions">
            <ConnectionRailLead
                expectAckEnabled={over.expectAckEnabled ?? false}
                onExpectAckChange={over.onExpectAckChange ?? vi.fn()}
                onSend={over.onSend ?? vi.fn()}
                transport={transport}
            />
        </EditorRail>,
        { wrapper: AppProviders },
    );
}

describe('what leads the rail of an event', () => {
    it('sends when the first button is pressed', () => {
        const onSend = vi.fn();

        draw('websocket', { onSend });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));

        expect(onSend).toHaveBeenCalledOnce();
    });

    it('closes with a line that parts it from the tools of the editor', () => {
        draw('socketio');

        const toolbar = screen.getByRole('toolbar');

        expect(toolbar.lastElementChild).toHaveAttribute('data-part', 'editor-rail-rule');
    });

    it('offers the ack only to the transport that has one, lit while it is waited for', () => {
        draw('socketio', { expectAckEnabled: true });

        expect(screen.getByRole('button', { name: 'Wait for ack' })).toHaveAttribute(
            'aria-pressed',
            'true',
        );
    });

    it.each(['websocket', 'graphql'] as const)(
        'leaves the ack out on a %s connection',
        (transport) => {
            draw(transport);

            expect(screen.queryByRole('button', { name: 'Wait for ack' })).toBeNull();
        },
    );

    it('tells the opposite of what the ack is when it is pressed', () => {
        const onExpectAckChange = vi.fn();

        draw('socketio', { expectAckEnabled: true, onExpectAckChange });
        fireEvent.click(screen.getByRole('button', { name: 'Wait for ack' }));

        expect(onExpectAckChange).toHaveBeenCalledExactlyOnceWith(false);
    });
});
