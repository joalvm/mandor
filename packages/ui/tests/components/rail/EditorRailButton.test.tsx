import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EditorRail, EditorRailButton } from '../../../src/index.js';

describe('a button of the rail', () => {
    it('runs its action by click and is named by its label alone', () => {
        const onClick = vi.fn();

        render(
            <EditorRail label="Actions">
                <EditorRailButton
                    detail="Pretty prints the text"
                    icon="format"
                    label="Format"
                    onClick={onClick}
                    shortcut="Shift+Alt+F"
                />
            </EditorRail>,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Format' }));

        expect(onClick).toHaveBeenCalledOnce();
    });

    it('says its detail and its keys in the tooltip, never in its name', async () => {
        render(
            <EditorRail label="Actions">
                <EditorRailButton
                    detail="Pretty prints the text"
                    icon="format"
                    label="Format"
                    shortcut="Shift+Alt+F"
                />
            </EditorRail>,
        );

        fireEvent.focus(screen.getByRole('button', { name: 'Format' }));

        const tip = await screen.findByRole('tooltip');

        expect(tip).toHaveTextContent('Format');
        expect(tip).toHaveTextContent('Pretty prints the text');
        expect(tip).toHaveTextContent('Shift');
        expect(screen.getByRole('button', { name: 'Format' })).toBeInTheDocument();
    });

    it('is pressed in when it is on and says nothing about it when it is a plain action', () => {
        render(
            <EditorRail label="Actions">
                <EditorRailButton icon="wrap-text" label="Wrap" active />
                <EditorRailButton icon="format" label="Format" />
            </EditorRail>,
        );

        expect(screen.getByRole('button', { name: 'Wrap' })).toHaveAttribute(
            'aria-pressed',
            'true',
        );
        expect(screen.getByRole('button', { name: 'Format' })).not.toHaveAttribute('aria-pressed');
    });
});
