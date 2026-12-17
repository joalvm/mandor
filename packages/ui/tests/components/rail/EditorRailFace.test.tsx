import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { EditorRailFace } from '../../../src/components/rail/EditorRailFace.js';

describe('the face of a rail button', () => {
    it('is named by its label and carries the icon the sheet moves by name', () => {
        render(<EditorRailFace icon="docs" label="Documentation" />);

        const button = screen.getByRole('button', { name: 'Documentation' });

        expect(button).toHaveAttribute('data-icon', 'docs');
        expect(button).toHaveAttribute('type', 'button');
        expect(button).toHaveAttribute('data-focus-frame');
        expect(button.querySelector('svg')).not.toBeNull();
    });

    it('carries no pressed state unless it is asked to', () => {
        const { rerender } = render(<EditorRailFace icon="docs" label="Documentation" />);

        expect(screen.getByRole('button')).not.toHaveAttribute('aria-pressed');

        rerender(<EditorRailFace active={false} icon="docs" label="Documentation" />);

        expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');

        rerender(<EditorRailFace active icon="docs" label="Documentation" />);

        expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
    });

    it('hands the ref and the rest of its props to the button, so a layer can trigger from it', () => {
        const ref = createRef<HTMLButtonElement>();
        const onClick = vi.fn();

        render(
            <EditorRailFace
                aria-expanded="true"
                icon="docs"
                label="Open"
                onClick={onClick}
                ref={ref}
            />,
        );

        expect(ref.current).toBe(screen.getByRole('button', { name: 'Open' }));
        expect(ref.current).toHaveAttribute('aria-expanded', 'true');
        ref.current?.click();
        expect(onClick).toHaveBeenCalledOnce();
    });
});
