import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EditorRail, EditorRailButton } from '../../../src/index.js';
import { allByPart, byPart } from '../../../src/testing/by-part.js';
import { OnSide } from './on-side.js';

describe('the tooltip of a rail button', () => {
    it('opens toward the editor: to the left of a rail on the right', async () => {
        render(
            <OnSide side="right">
                <EditorRail label="Actions">
                    <EditorRailButton icon="format" label="Format" />
                </EditorRail>
            </OnSide>,
        );

        fireEvent.focus(screen.getByRole('button', { name: 'Format' }));
        await screen.findByRole('tooltip');

        expect(byPart('editor-rail-tip')).toHaveAttribute('data-side', 'left');
    });

    it('opens to the right of a rail on the left', async () => {
        render(
            <OnSide side="left">
                <EditorRail label="Actions">
                    <EditorRailButton icon="format" label="Format" />
                </EditorRail>
            </OnSide>,
        );

        fireEvent.focus(screen.getByRole('button', { name: 'Format' }));
        await screen.findByRole('tooltip');

        expect(byPart('editor-rail-tip')).toHaveAttribute('data-side', 'right');
    });

    it('draws each key of the shortcut as a keycap and nothing for what is not given', async () => {
        render(
            <EditorRail label="Actions">
                <EditorRailButton icon="format" label="Format" shortcut="Shift+Alt+F" />
            </EditorRail>,
        );

        fireEvent.focus(screen.getByRole('button', { name: 'Format' }));
        await screen.findByRole('tooltip');

        expect(
            [...byPart('editor-rail-tip-keys').querySelectorAll('kbd')].map(
                (key) => key.textContent,
            ),
        ).toEqual(['Shift', 'Alt', 'F']);
        expect(allByPart('editor-rail-tip-detail')).toHaveLength(0);
    });
});
