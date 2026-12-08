import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { IconButton, ListRow, RowActions, RowLabel, TooltipProvider } from '../../../src/index.js';

function Wrapper({ children }: { children: ReactNode }) {
    return <TooltipProvider>{children}</TooltipProvider>;
}

describe('the actions of a row', () => {
    it('leave the row named by its label alone and keep their buttons reachable', () => {
        render(
            <ListRow onSelect={vi.fn()} selected={false}>
                <RowLabel>gateway</RowLabel>
                <RowActions>
                    <IconButton icon="more-horizontal" label="Opciones" />
                </RowActions>
            </ListRow>,
            { wrapper: Wrapper },
        );

        const row = screen.getByRole('option', { name: 'gateway' });

        expect(within(row).getByRole('button', { name: 'Opciones' })).toBeInTheDocument();
    });

    it('float over the end of the row instead of taking a place in its line', () => {
        render(
            <ListRow onSelect={vi.fn()} selected={false}>
                <RowLabel>gateway</RowLabel>
                <RowActions>
                    <IconButton icon="more-horizontal" label="Opciones" />
                </RowActions>
            </ListRow>,
            { wrapper: Wrapper },
        );

        const row = screen.getByRole('option', { name: 'gateway' });
        const button = within(row).getByRole('button', { name: 'Opciones' });

        expect(row).toHaveClass('relative');
        expect(button.closest('[data-part="row-actions"]')).toHaveClass('absolute');
    });

    /** A display utility sits in a later layer than the stylesheet that hides them during a rename. */
    it('leave their display to the stylesheet, which drops them while the name is typed', () => {
        render(
            <ListRow onSelect={vi.fn()} selected={false}>
                <RowLabel>gateway</RowLabel>
                <RowActions>
                    <IconButton icon="more-horizontal" label="Opciones" />
                </RowActions>
            </ListRow>,
            { wrapper: Wrapper },
        );

        const actions = screen.getByRole('button', { name: 'Opciones' }).parentElement;

        for (const display of ['flex', 'hidden', 'inline-flex', 'block']) {
            expect(actions).not.toHaveClass(display);
        }
    });
});
