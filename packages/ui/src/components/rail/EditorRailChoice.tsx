import { Icon, type IconName } from '@mandor/icons';
import type { ComponentProps } from 'react';

type EditorRailChoiceProps = Omit<ComponentProps<'button'>, 'children' | 'type'> & {
    icon: IconName;
    label: string;
};

/** One card of the choices an editor starts from: a glyph over its name. */
export function EditorRailChoice({ icon, label, ...props }: EditorRailChoiceProps) {
    return (
        <button {...props} data-focus-frame="" data-part="editor-rail-choice" type="button">
            <Icon name={icon} />
            {label}
        </button>
    );
}
