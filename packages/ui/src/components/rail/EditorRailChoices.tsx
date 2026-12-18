import type { PropsWithChildren } from 'react';

type EditorRailChoicesProps = PropsWithChildren<{
    /** What the cards choose among, for whoever hears the group. */
    label: string;
}>;

/**
 * What an editor shows in its place while there is nothing to write yet: cards, each a way to
 * start, in a centred grid of fixed columns. The first card chosen is the editor, with its rail.
 */
export function EditorRailChoices({ children, label }: EditorRailChoicesProps) {
    return (
        <div data-part="editor-rail-choices">
            <div aria-label={label} data-part="editor-rail-choice-grid" role="group">
                {children}
            </div>
        </div>
    );
}
