import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EditorRail, EditorRailSend } from '../../../src/index.js';
import { byPart } from '../../../src/testing/by-part.js';

describe('the send button of a rail', () => {
    it('sends on a click, in the accent, and is named by its label', () => {
        const onClick = vi.fn();

        render(
            <EditorRail label="Actions">
                <EditorRailSend label="Send" onClick={onClick} shortcut="Ctrl+Enter" />
            </EditorRail>,
        );

        const button = screen.getByRole('button', { name: 'Send' });

        expect(button).toHaveAttribute('data-variant', 'primary');

        fireEvent.click(button);

        expect(onClick).toHaveBeenCalledOnce();
    });

    it('keeps the plane still until it is clicked, and flies it again on every click', () => {
        render(
            <EditorRail label="Actions">
                <EditorRailSend label="Send" onClick={vi.fn()} />
            </EditorRail>,
        );

        const first = byPart('editor-rail-send-icon');

        expect(first).not.toHaveAttribute('data-flying');

        fireEvent.click(screen.getByRole('button', { name: 'Send' }));

        const second = byPart('editor-rail-send-icon');

        expect(second).toHaveAttribute('data-flying');
        expect(second).not.toBe(first);

        fireEvent.click(screen.getByRole('button', { name: 'Send' }));

        expect(byPart('editor-rail-send-icon')).not.toBe(second);
    });

    it('says its keys in the tooltip', async () => {
        render(
            <EditorRail label="Actions">
                <EditorRailSend label="Send" onClick={vi.fn()} shortcut="Ctrl+Enter" />
            </EditorRail>,
        );

        fireEvent.focus(screen.getByRole('button', { name: 'Send' }));

        expect(await screen.findByRole('tooltip')).toHaveTextContent('Ctrl');
    });

    it('stands as the trigger of a layer: it takes what the layer hands down and still sends', () => {
        const onClick = vi.fn();
        const onTrigger = vi.fn();

        render(
            <EditorRail label="Actions">
                <EditorRailSend
                    aria-expanded="false"
                    label="Send"
                    onClick={(event) => {
                        onTrigger(event.type);
                        onClick();
                    }}
                />
            </EditorRail>,
        );

        const button = screen.getByRole('button', { name: 'Send' });

        expect(button).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(button);

        expect(onTrigger).toHaveBeenCalledExactlyOnceWith('click');
        expect(onClick).toHaveBeenCalledOnce();
    });
});
