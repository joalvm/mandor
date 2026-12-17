import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EditorRail, EditorRailButton, EditorRailRule } from '../../../src/index.js';

describe('the rule between two groups of a rail', () => {
    it('is a separator inside the toolbar, and the arrows skip it', () => {
        render(
            <EditorRail label="Actions">
                <EditorRailButton icon="format" label="Format" />
                <EditorRailRule />
                <EditorRailButton icon="generate" label="Generate" />
            </EditorRail>,
        );

        const toolbar = screen.getByRole('toolbar', { name: 'Actions' });
        const rule = screen.getByRole('separator');

        expect(toolbar.contains(rule)).toBe(true);
        expect(rule).toHaveAttribute('data-part', 'editor-rail-rule');
        expect(rule).not.toHaveAttribute('tabindex');
    });
});
