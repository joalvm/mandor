import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
    EditorRail,
    EditorRailButton,
    EditorRailProvider,
    type RailSide,
} from '../../../src/index.js';

const LABELS = { moveLeft: 'Move left', moveRight: 'Move right', settings: 'Editor settings' };

function drawRail(side: RailSide, onMove = vi.fn(), onSettings = vi.fn()) {
    return (
        <EditorRailProvider labels={LABELS} onMove={onMove} onSettings={onSettings} side={side}>
            <EditorRail label="Actions">
                <EditorRailButton icon="format" label="Format" />
            </EditorRail>
        </EditorRailProvider>
    );
}

describe('the menu of the rail', () => {
    it('offers the other side and the settings at the pointer', async () => {
        render(drawRail('right'));

        fireEvent.contextMenu(screen.getByRole('toolbar', { name: 'Actions' }));

        expect(await screen.findByRole('menuitem', { name: 'Move left' })).toBeInTheDocument();
        expect(screen.getByRole('menuitem', { name: 'Editor settings' })).toBeInTheDocument();
        expect(screen.queryByRole('menuitem', { name: 'Move right' })).toBeNull();
    });

    it('offers to move right when the rail is on the left, and says which side it asks for', async () => {
        const onMove = vi.fn();

        render(drawRail('left', onMove));
        fireEvent.contextMenu(screen.getByRole('toolbar', { name: 'Actions' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Move right' }));

        expect(onMove).toHaveBeenCalledExactlyOnceWith('right');
    });

    it('moves to the left from the right', async () => {
        const onMove = vi.fn();

        render(drawRail('right', onMove));
        fireEvent.contextMenu(screen.getByRole('toolbar', { name: 'Actions' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Move left' }));

        expect(onMove).toHaveBeenCalledExactlyOnceWith('left');
    });

    it('opens the settings of the editor', async () => {
        const onSettings = vi.fn();

        render(drawRail('right', vi.fn(), onSettings));
        fireEvent.contextMenu(screen.getByRole('toolbar', { name: 'Actions' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Editor settings' }));

        expect(onSettings).toHaveBeenCalledOnce();
    });

    it('draws no menu for a rail with no provider', () => {
        render(
            <EditorRail label="Actions">
                <EditorRailButton icon="format" label="Format" />
            </EditorRail>,
        );

        fireEvent.contextMenu(screen.getByRole('toolbar', { name: 'Actions' }));

        expect(screen.queryByRole('menu')).toBeNull();
    });
});
