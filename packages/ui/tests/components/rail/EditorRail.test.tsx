import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EditorRail, EditorRailButton, EditorRailRule } from '../../../src/index.js';
import { OnSide } from './on-side.js';
import { byPart } from '../../../src/testing/by-part.js';

function drawRail(side: 'left' | 'right' = 'right') {
    return (
        <OnSide side={side}>
            <EditorRail label="Editor actions">
                <EditorRailButton icon="format" label="Format" />
                <EditorRailRule />
                <EditorRailButton icon="generate" label="Generate" />
                <EditorRailButton icon="sliders" label="Options" />
            </EditorRail>
        </OnSide>
    );
}

describe('the rail of an editor', () => {
    it('is one vertical toolbar with the name it is given', () => {
        render(drawRail());

        const rail = screen.getByRole('toolbar', { name: 'Editor actions' });

        expect(rail).toHaveAttribute('aria-orientation', 'vertical');
        expect(rail).toHaveAttribute('data-side', 'right');
    });

    it('walks its buttons with the arrows, Home and End, and skips the rule', async () => {
        render(drawRail());

        const format = screen.getByRole('button', { name: 'Format' });
        const generate = screen.getByRole('button', { name: 'Generate' });
        const options = screen.getByRole('button', { name: 'Options' });

        act(() => {
            format.focus();
        });
        act(() => {
            fireEvent.keyDown(format, { key: 'ArrowDown' });
        });
        await waitFor(() => {
            expect(generate).toHaveFocus();
        });

        act(() => {
            fireEvent.keyDown(generate, { key: 'End' });
        });
        await waitFor(() => {
            expect(options).toHaveFocus();
        });

        act(() => {
            fireEvent.keyDown(options, { key: 'Home' });
        });
        await waitFor(() => {
            expect(format).toHaveFocus();
        });
    });

    it('stands on the side it is asked to', () => {
        const { rerender } = render(drawRail('left'));

        expect(byPart('editor-rail')).toHaveAttribute('data-side', 'left');

        rerender(drawRail('right'));

        expect(byPart('editor-rail')).toHaveAttribute('data-side', 'right');
    });

    it('enters from the editor only when the side changes, not when it mounts', () => {
        const { rerender } = render(drawRail('right'));

        expect(byPart('editor-rail')).not.toHaveAttribute('data-arrived');

        rerender(drawRail('left'));

        expect(byPart('editor-rail')).toHaveAttribute('data-arrived', 'left');

        rerender(drawRail('right'));

        expect(byPart('editor-rail')).toHaveAttribute('data-arrived', 'right');
    });

    it('draws no button of its own: an empty rail has nothing for the sheet to keep', () => {
        render(<EditorRail label="Editor actions" />);

        expect(screen.queryAllByRole('button')).toHaveLength(0);
    });
});
