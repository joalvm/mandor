import { Icon, type IconName } from '@mandor/icons';
import type { ComponentProps } from 'react';

type EditorRailFaceProps = Omit<ComponentProps<'button'>, 'aria-label' | 'title'> & {
    /** Pressed in: the action is on or its layer is open. Without it the button carries no state. */
    active?: boolean | undefined;
    icon: IconName;
    label: string;
};

/**
 * The button itself, with nothing around it. It takes every prop the layers that wrap it hand
 * down, `ref` included, so a tooltip, a toolbar item and a menu trigger can all stand on it.
 */
export function EditorRailFace({ active, icon, label, ...props }: EditorRailFaceProps) {
    return (
        <button
            {...props}
            aria-label={label}
            aria-pressed={active ?? undefined}
            data-focus-frame=""
            data-icon={icon}
            data-part="editor-rail-button"
            type={props.type ?? 'button'}
        >
            <Icon name={icon} />
        </button>
    );
}
