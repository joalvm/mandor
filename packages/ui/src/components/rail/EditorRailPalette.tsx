import { Icon, type IconName } from '@mandor/icons';
import { DropdownMenu, Toolbar } from 'radix-ui';
import { useState } from 'react';

import { EditorRailFace } from './EditorRailFace.js';
import { EditorRailTip } from './EditorRailTip.js';
import { useEditorRailSide } from './rail-context.js';

type PaletteOption = {
    icon: IconName;
    label: string;
    /** What stands after the name, quieter: an example of what the option does. */
    note?: string | undefined;
    value: string;
};

type PaletteGroup = { label: string; options: readonly PaletteOption[] };

type EditorRailPaletteProps = {
    /** What the choice is now, in the tooltip under the name. */
    detail?: string | undefined;
    /** Lists of options, one after another; a line parts the lists. */
    groups: readonly PaletteGroup[];
    /** The glyph of the option chosen: the button shows the choice, the tooltip names it. */
    icon: IconName;
    label: string;
    onValueChange: (value: string) => void;
    value: string;
};

function PaletteDivider({ first }: { first: boolean }) {
    if (first) {
        return null;
    }

    return <DropdownMenu.Separator data-part="editor-rail-palette-rule" />;
}

function PaletteNote({ note }: { note: string | undefined }) {
    if (note === undefined) {
        return null;
    }

    // The space is only for the name a reader hears: the row is a flex line, which draws none.
    return (
        <>
            {' '}
            <span data-part="editor-rail-palette-note">{note}</span>
        </>
    );
}

function PaletteOptions({ group, first }: { first: boolean; group: PaletteGroup }) {
    return (
        <>
            <PaletteDivider first={first} />
            <DropdownMenu.Group aria-label={group.label} data-part="editor-rail-palette-group">
                {group.options.map((option) => (
                    <DropdownMenu.RadioItem
                        data-part="editor-rail-palette-option"
                        key={option.value}
                        value={option.value}
                    >
                        <Icon name={option.icon} />
                        {option.label}
                        <PaletteNote note={option.note} />
                    </DropdownMenu.RadioItem>
                ))}
            </DropdownMenu.Group>
        </>
    );
}

/**
 * A choice among a few options, as a button that shows the one chosen and opens a list beside the
 * rail, toward the editor. The list is short, so there is no search; the chosen row is filled and
 * heavier, with no check. The tooltip stays out of the way while the list is open.
 *
 * The trigger nests in this order: tooltip, toolbar item, menu trigger, button. The toolbar sees
 * the arrow keys first and walks to the next button; Enter and Space reach the menu trigger and
 * open the list. A menu trigger outside the toolbar item would open on the down arrow instead.
 */
export function EditorRailPalette({
    detail,
    groups,
    icon,
    label,
    onValueChange,
    value,
}: EditorRailPaletteProps) {
    const { towardEditor } = useEditorRailSide();
    // Tells the tooltip to stand down; the menu keeps its own open state otherwise.
    const [open, setOpen] = useState(false);

    return (
        <DropdownMenu.Root onOpenChange={setOpen} open={open}>
            <EditorRailTip detail={detail} label={label} suppressed={open}>
                <Toolbar.Button asChild>
                    <DropdownMenu.Trigger asChild>
                        <EditorRailFace icon={icon} label={label} />
                    </DropdownMenu.Trigger>
                </Toolbar.Button>
            </EditorRailTip>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="start"
                    alignOffset={-5}
                    className="z-dropdown"
                    data-part="editor-rail-palette"
                    side={towardEditor}
                    sideOffset={10}
                >
                    <DropdownMenu.RadioGroup onValueChange={onValueChange} value={value}>
                        {groups.map((group, index) => (
                            <PaletteOptions first={index === 0} group={group} key={group.label} />
                        ))}
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
