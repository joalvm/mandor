import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EditorRailChoice, EditorRailChoices } from '../../../src/index.js';

describe('the choices an editor starts from', () => {
    it('are a group named by what they choose among, with one button for each card', () => {
        render(
            <EditorRailChoices label="Body type">
                <EditorRailChoice icon="json" label="JSON" />
                <EditorRailChoice icon="text" label="Text" />
            </EditorRailChoices>,
        );

        const group = screen.getByRole('group', { name: 'Body type' });

        expect(group.querySelectorAll('button')).toHaveLength(2);
        expect(screen.getByRole('button', { name: 'JSON' })).toHaveAttribute('data-focus-frame');
    });

    it('answer a press with the card pressed, and carry a glyph', () => {
        const onClick = vi.fn();

        render(
            <EditorRailChoices label="Body type">
                <EditorRailChoice icon="json" label="JSON" onClick={onClick} />
            </EditorRailChoices>,
        );
        fireEvent.click(screen.getByRole('button', { name: 'JSON' }));

        expect(onClick).toHaveBeenCalledOnce();
        expect(screen.getByRole('button', { name: 'JSON' }).querySelector('svg')).not.toBeNull();
    });
});
