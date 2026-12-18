import type { IconName } from '@mandor/icons';
import { Toolbar } from 'radix-ui';
import type { ComponentProps } from 'react';

import { EditorRailFace } from './EditorRailFace.js';
import { EditorRailTip } from './EditorRailTip.js';

type EditorRailButtonProps = Omit<ComponentProps<'button'>, 'aria-label' | 'title'> & {
    /** Pressed in: the action is on or its layer is open. Without it the button carries no state. */
    active?: boolean | undefined;
    /** What the action does right now, in the tooltip under the name. */
    detail?: string | undefined;
    icon: IconName;
    label: string;
    /** The keys that run the same action, said in the tooltip and never in the name. */
    shortcut?: string | undefined;
};

/**
 * One action of a rail: an icon, the name it is read by and a tooltip that says the rest. A button
 * that does not apply is not drawn at all, so it never has a disabled form. It passes `ref` and
 * every other prop to the button, so it can be the trigger of a layer.
 */
export function EditorRailButton({
    active,
    detail,
    icon,
    label,
    shortcut,
    ...props
}: EditorRailButtonProps) {
    return (
        <EditorRailTip detail={detail} label={label} shortcut={shortcut}>
            <Toolbar.Button asChild>
                <EditorRailFace {...props} active={active} icon={icon} label={label} />
            </Toolbar.Button>
        </EditorRailTip>
    );
}
