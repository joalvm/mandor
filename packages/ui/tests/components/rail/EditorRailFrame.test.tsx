import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EditorRail, EditorRailButton, EditorRailFrame } from '../../../src/index.js';
import { OnSide } from './on-side.js';
import { byPart } from '../../../src/testing/by-part.js';

describe('the frame of an editor and its rail', () => {
    it('keeps the editor first and the rail last, whichever side the rail stands on', () => {
        const { rerender } = render(
            <EditorRailFrame>
                <textarea aria-label="Body" />
                <OnSide side="right">
                    <EditorRail label="Actions">
                        <EditorRailButton icon="format" label="Format" />
                    </EditorRail>
                </OnSide>
            </EditorRailFrame>,
        );
        const frame = byPart('editor-rail-frame');

        expect(frame.firstElementChild?.tagName).toBe('TEXTAREA');
        expect(frame.lastElementChild).toBe(byPart('editor-rail'));

        rerender(
            <EditorRailFrame>
                <textarea aria-label="Body" />
                <OnSide side="left">
                    <EditorRail label="Actions">
                        <EditorRailButton icon="format" label="Format" />
                    </EditorRail>
                </OnSide>
            </EditorRailFrame>,
        );

        expect(frame.firstElementChild?.tagName).toBe('TEXTAREA');
        expect(frame.lastElementChild).toBe(byPart('editor-rail'));
    });

    it('does not mount the editor again when the rail changes sides', () => {
        const { rerender } = render(
            <EditorRailFrame>
                <textarea aria-label="Body" />
                <OnSide side="right">
                    <EditorRail label="Actions">
                        <EditorRailButton icon="format" label="Format" />
                    </EditorRail>
                </OnSide>
            </EditorRailFrame>,
        );
        const before = byPart('editor-rail-frame').firstElementChild;

        rerender(
            <EditorRailFrame>
                <textarea aria-label="Body" />
                <OnSide side="left">
                    <EditorRail label="Actions">
                        <EditorRailButton icon="format" label="Format" />
                    </EditorRail>
                </OnSide>
            </EditorRailFrame>,
        );

        expect(byPart('editor-rail-frame').firstElementChild).toBe(before);
    });
});
