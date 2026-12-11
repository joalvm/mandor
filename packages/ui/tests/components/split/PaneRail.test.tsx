import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PaneRail } from '../../../src/index.js';

describe('the PaneRail of a folded half', () => {
    it('names the half it folds and opens it again from anywhere along it', () => {
        const onOpen = vi.fn();

        render(<PaneRail label="Documentation" onOpen={onOpen} />);

        const rail = screen.getByRole('button', { name: 'Documentation' });

        expect(rail).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(rail);

        expect(onOpen).toHaveBeenCalledOnce();
    });
});
