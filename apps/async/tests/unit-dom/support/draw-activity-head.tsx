import { MessagesProvider } from '@mandor/i18n';
import { TooltipProvider } from '@mandor/ui';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

import type { ActivityEntry } from '../../../src/renderer/activity/activity-entry.js';
import type { TimelineNarrowing } from '../../../src/renderer/activity/lib/timeline-narrowing.js';
import { ActivityHead } from '../../../src/renderer/activity/components/panel/ActivityHead.js';

export const ONE_ENTRY: ActivityEntry[] = [
    {
        at: 1,
        bytes: 4,
        detail: { at: 1, data: 'hola', direction: 'in', environmentId: null },
        id: 'one',
        kind: 'connection-message',
    },
];

export const ALL_SIDES: TimelineNarrowing = {
    query: '',
    schemaOnly: false,
    keepalive: false,
    operationId: null,
    sides: { inbound: true, other: true, outbound: true },
};

export function Wrapper({ children }: { children: ReactNode }) {
    return (
        <MessagesProvider preferences={{ language: 'es' }}>
            <TooltipProvider>{children}</TooltipProvider>
        </MessagesProvider>
    );
}

export function draw(
    narrowing: TimelineNarrowing = ALL_SIDES,
    entries: ActivityEntry[] = ONE_ENTRY,
): {
    onClear: () => void;
    onExport: () => void;
    onNarrowingChange: (next: TimelineNarrowing) => void;
    rerender: (narrowing: TimelineNarrowing) => void;
} {
    const onClear = vi.fn();
    const onExport = vi.fn();
    const onNarrowingChange = vi.fn();

    const head = (
        <ActivityHead
            entries={entries}
            narrowing={narrowing}
            onClear={onClear}
            onNarrowingChange={onNarrowingChange}
            onExport={onExport}
        />
    );
    const view = render(<Wrapper>{head}</Wrapper>);

    return {
        onClear,
        onExport,
        onNarrowingChange,
        rerender: (next: TimelineNarrowing) => {
            view.rerender(
                <Wrapper>
                    <ActivityHead
                        entries={entries}
                        narrowing={next}
                        onClear={onClear}
                        onNarrowingChange={onNarrowingChange}
                        onExport={onExport}
                    />
                </Wrapper>,
            );
        },
    };
}

/** Radix opens the menu on pointerdown of its trigger, and runs the line on click. */
export function openFilterMenu(): void {
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Filtrar' }), {
        button: 0,
        ctrlKey: false,
    });
}
