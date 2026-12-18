import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
    EditorRail,
    EditorRailButton,
    EditorRailPalette,
    type RailSide,
} from '../../../src/index.js';
import { OnSide } from './on-side.js';
import { allByPart, byPart } from '../../../src/testing/by-part.js';

const GROUPS = [
    {
        label: 'Text',
        options: [
            { icon: 'json', label: 'JSON', value: 'json' },
            { icon: 'text', label: 'Text', value: 'text' },
        ],
    },
    { label: 'No body', options: [{ icon: 'none', label: 'None', value: 'none' }] },
] as const;

function drawRail(onValueChange = vi.fn(), side: RailSide = 'right') {
    return (
        <OnSide side={side}>
            <EditorRail label="Actions">
                <EditorRailPalette
                    detail="JSON"
                    groups={GROUPS}
                    icon="json"
                    label="Type"
                    onValueChange={onValueChange}
                    value="json"
                />
                <EditorRailButton icon="format" label="Format" />
            </EditorRail>
        </OnSide>
    );
}

describe('the palette of a rail', () => {
    it('is a button of the toolbar named by its label, with its list closed', () => {
        render(drawRail());

        const trigger = screen.getByRole('button', { name: 'Type' });

        expect(screen.getByRole('toolbar').contains(trigger)).toBe(true);
        expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('walks to the next button on the down arrow and opens nothing', async () => {
        render(drawRail());

        const trigger = screen.getByRole('button', { name: 'Type' });

        act(() => {
            trigger.focus();
        });
        act(() => {
            fireEvent.keyDown(trigger, { key: 'ArrowDown' });
        });

        await waitFor(() => {
            expect(screen.getByRole('button', { name: 'Format' })).toHaveFocus();
        });
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('opens its list on Enter', async () => {
        render(drawRail());

        const trigger = screen.getByRole('button', { name: 'Type' });

        act(() => {
            trigger.focus();
        });
        act(() => {
            fireEvent.keyDown(trigger, { key: 'Enter' });
        });

        expect(await screen.findByRole('menu')).toBeInTheDocument();
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('opens its list on a click, with the chosen option checked and no check drawn', async () => {
        render(drawRail());

        fireEvent.pointerDown(screen.getByRole('button', { name: 'Type' }), {
            button: 0,
            ctrlKey: false,
        });

        const menu = await screen.findByRole('menu');
        const chosen = within(menu).getByRole('menuitemradio', { name: 'JSON' });

        expect(chosen).toHaveAttribute('aria-checked', 'true');
        expect(within(menu).getByRole('menuitemradio', { name: 'Text' })).toHaveAttribute(
            'aria-checked',
            'false',
        );
        expect(within(chosen).queryByRole('img')).toBeNull();
        expect(chosen.querySelectorAll('svg')).toHaveLength(1);
    });

    it('draws each list as a group with its name and parts them with a line', async () => {
        render(drawRail());

        fireEvent.keyDown(screen.getByRole('button', { name: 'Type' }), { key: 'Enter' });

        const menu = await screen.findByRole('menu');

        expect(within(menu).getByRole('group', { name: 'Text' })).toBeInTheDocument();
        expect(within(menu).getByRole('group', { name: 'No body' })).toBeInTheDocument();
        expect(within(menu).getAllByRole('separator')).toHaveLength(1);
    });

    it('says a note after the name of the option that has one, and none for the others', async () => {
        render(
            <EditorRail label="Actions">
                <EditorRailPalette
                    groups={[
                        {
                            label: 'Style',
                            options: [
                                { icon: 'json', label: 'JSON', note: 'a={"b":1}', value: 'json' },
                                { icon: 'text', label: 'Text', value: 'text' },
                            ],
                        },
                    ]}
                    icon="json"
                    label="Style"
                    onValueChange={vi.fn()}
                    value="json"
                />
            </EditorRail>,
        );
        fireEvent.keyDown(screen.getByRole('button', { name: 'Style' }), { key: 'Enter' });

        const menu = await screen.findByRole('menu');
        const noted = within(menu).getByRole('menuitemradio', { name: 'JSON a={"b":1}' });

        expect(within(noted).getByText('a={"b":1}')).toHaveAttribute(
            'data-part',
            'editor-rail-palette-note',
        );
        expect(allByPart('editor-rail-palette-note')).toHaveLength(1);
    });

    it('tells the choice and closes when an option is picked', async () => {
        const onValueChange = vi.fn();

        render(drawRail(onValueChange));
        fireEvent.keyDown(screen.getByRole('button', { name: 'Type' }), { key: 'Enter' });
        fireEvent.click(await screen.findByRole('menuitemradio', { name: 'None' }));

        expect(onValueChange).toHaveBeenCalledWith('none');
        await waitFor(() => {
            expect(screen.queryByRole('menu')).toBeNull();
        });
    });

    it('opens toward the editor on either side', async () => {
        const { unmount } = render(drawRail(vi.fn(), 'right'));

        fireEvent.keyDown(screen.getByRole('button', { name: 'Type' }), { key: 'Enter' });
        await screen.findByRole('menu');

        expect(byPart('editor-rail-palette')).toHaveAttribute('data-side', 'left');

        unmount();
        render(drawRail(vi.fn(), 'left'));
        fireEvent.keyDown(screen.getByRole('button', { name: 'Type' }), { key: 'Enter' });
        await screen.findByRole('menu');

        expect(byPart('editor-rail-palette')).toHaveAttribute('data-side', 'right');
    });

    it('keeps its tooltip closed while the list is open', async () => {
        render(drawRail());

        const trigger = screen.getByRole('button', { name: 'Type' });

        fireEvent.focus(trigger);
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Type');

        fireEvent.keyDown(trigger, { key: 'Enter' });
        await screen.findByRole('menu');

        await waitFor(() => {
            expect(screen.queryByRole('tooltip')).toBeNull();
        });
    });
});
