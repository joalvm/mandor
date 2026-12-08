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
});
