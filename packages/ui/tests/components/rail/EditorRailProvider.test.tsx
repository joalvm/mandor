import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EditorRail, EditorRailButton } from '../../../src/index.js';
import { byPart } from '../../../src/testing/by-part.js';
import { OnSide } from './on-side.js';

function drawRail() {
    return (
        <EditorRail label="Actions">
            <EditorRailButton icon="format" label="Format" />
        </EditorRail>
    );
}

describe('the provider of the rails', () => {
    it('stands every rail under it on its side', () => {
        render(
            <OnSide side="left">
                {drawRail()}
                {drawRail()}
            </OnSide>,
        );

        expect(
            document.querySelectorAll('[data-part="editor-rail"][data-side="left"]'),
        ).toHaveLength(2);
    });

    it('moves them all when its side changes', () => {
        const { rerender } = render(<OnSide side="right">{drawRail()}</OnSide>);

        expect(byPart('editor-rail')).toHaveAttribute('data-side', 'right');

        rerender(<OnSide side="left">{drawRail()}</OnSide>);

        expect(byPart('editor-rail')).toHaveAttribute('data-side', 'left');
    });

    it('leaves a rail with no provider on the right', () => {
        render(drawRail());

        expect(byPart('editor-rail')).toHaveAttribute('data-side', 'right');
    });
});
