import { EditorRail } from '@mandor/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OperationSend } from '../../../../../../src/renderer/features/operations/components/panel/OperationSend.js';
import type { OutboundTarget } from '../../../../../../src/renderer/outbound/outbound-port.js';
import { AppProviders } from '../../../../support/app-providers.js';

function target(id: string, live: boolean): OutboundTarget {
    return { environmentId: null, id, live, name: id, transport: 'graphql' };
}

function draw(targets: OutboundTarget[]) {
    const onNewConnection = vi.fn();
    const onSend = vi.fn();

    render(
        <EditorRail label="Editor actions">
            <OperationSend
                onNewConnection={onNewConnection}
                onSend={onSend}
                targets={() => targets}
            />
        </EditorRail>,
        { wrapper: AppProviders },
    );

    return { onNewConnection, onSend };
}

/** Radix opens a popover on the click of its trigger. */
function press(): void {
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
}

afterEach(() => {
    cleanup();
});

describe('the send button of an operation', () => {
    it('sends through the only connection that is up without asking', () => {
        const { onSend } = draw([target('alpha', true), target('beta', false)]);

        press();

        expect(onSend).toHaveBeenCalledWith(target('alpha', true));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('asks which one when two are up, and sends through the one picked', () => {
        const { onSend } = draw([target('alpha', true), target('beta', true)]);

        press();
        fireEvent.click(screen.getByRole('button', { name: 'beta' }));

        expect(onSend).toHaveBeenCalledWith(target('beta', true));
    });

    it('lists the shut connections too, so one can be opened and used', () => {
        draw([target('alpha', false), target('beta', false)]);

        press();

        expect(screen.getByRole('button', { name: 'alpha' })).toBeVisible();
        expect(screen.getByRole('button', { name: 'beta' })).toBeVisible();
    });

    it('always ends in the way to a new connection, with none in the workspace', () => {
        const { onNewConnection } = draw([]);

        press();

        expect(screen.getByText('No GraphQL connections in this workspace')).toBeVisible();

        fireEvent.click(screen.getByRole('button', { name: 'New GraphQL connection' }));

        expect(onNewConnection).toHaveBeenCalledTimes(1);
    });

    it('offers the new connection beside the ones that exist', () => {
        draw([target('alpha', false), target('beta', false)]);

        press();

        expect(screen.getByRole('button', { name: 'New GraphQL connection' })).toBeVisible();
        expect(screen.queryByText('No GraphQL connections in this workspace')).toBeNull();
    });

    it('closes the list once a connection was picked', () => {
        draw([target('alpha', false), target('beta', false)]);

        press();
        fireEvent.click(screen.getByRole('button', { name: 'alpha' }));

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    /** The list opens on the side of the editor: the left one while the rail is at the right. */
    it('opens its list toward the editor', () => {
        draw([]);
        press();

        expect(screen.getByRole('dialog', { name: 'Send through' })).toHaveAttribute(
            'data-side',
            'left',
        );
    });
});
