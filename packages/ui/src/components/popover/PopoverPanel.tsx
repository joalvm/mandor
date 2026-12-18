import { Popover as PopoverPrimitive } from 'radix-ui';
import type { PropsWithChildren } from 'react';

type PopoverPanelProps = PropsWithChildren<{
    /**
     * Whether the panel takes the focus when it opens. A panel the user asked for takes it;
     * a panel the pointer opened leaves it where it was — the field under it is still being
     * typed into.
     */
    autofocus?: boolean | undefined;
    label: string;
    /** The edge of the trigger it opens on; a trigger beside an editor opens toward it. */
    side?: 'bottom' | 'left' | 'right' | 'top' | undefined;
}>;

/** What the popover opens: a small form, named so it can be reached without seeing it. */
export function PopoverPanel({ autofocus = true, children, label, side }: PopoverPanelProps) {
    return (
        <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
                align="start"
                aria-label={label}
                className="z-popover w-80 rounded-panel border border-border-subtle bg-surface-raised p-3 text-sm text-text-primary shadow-popover"
                data-part="popover-panel"
                onOpenAutoFocus={(event) => {
                    if (!autofocus) {
                        event.preventDefault();
                    }
                }}
                role="dialog"
                side={side}
                sideOffset={4}
            >
                {children}
            </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
    );
}
