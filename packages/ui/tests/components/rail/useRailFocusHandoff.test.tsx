import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EditorRail, EditorRailButton, EditorRailFrame } from '../../../src/index.js';

function drawFrame(withFormat: boolean) {
    return (
        <EditorRailFrame>
            <div>
                <textarea aria-label="Body" />
            </div>
            <EditorRail label="Actions">
                {withFormat ? <EditorRailButton icon="format" label="Format" /> : null}
                <EditorRailButton icon="generate" label="Generate" />
            </EditorRail>
        </EditorRailFrame>
    );
}

describe('the focus of a rail that loses the button it was on', () => {
    it('goes to the editor when the focused action stops being drawn', async () => {
        const { rerender } = render(drawFrame(true));

        act(() => {
            screen.getByRole('button', { name: 'Format' }).focus();
        });
        rerender(drawFrame(false));

        await waitFor(() => {
            expect(screen.getByRole('textbox', { name: 'Body' })).toHaveFocus();
        });
    });

    it('leaves the focus where it is when another button goes away', async () => {
        const { rerender } = render(drawFrame(true));

        act(() => {
            screen.getByRole('button', { name: 'Generate' }).focus();
        });
        rerender(drawFrame(false));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: 'Generate' })).toHaveFocus();
        });
    });

    it('does not take the focus when it was not in the rail', async () => {
        const { rerender } = render(drawFrame(true));

        act(() => {
            screen.getByRole('button', { name: 'Format' }).focus();
            screen.getByRole('button', { name: 'Generate' }).focus();
        });
        rerender(drawFrame(false));

        await waitFor(() => {
            expect(screen.queryByRole('button', { name: 'Format' })).toBeNull();
        });
        expect(screen.getByRole('button', { name: 'Generate' })).toHaveFocus();
    });
});
