import { Button, cn } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

/**
 * The hue of a name, as GraphiQL paints its docs: fields in blue, types in orange; a step of the
 * way back is quiet, because it is where the reader was and not what the schema holds.
 */
const TONES = {
    field: 'font-mono text-xs text-text-info',
    trail: 'text-text-secondary',
    type: 'font-mono text-xs text-text-warning',
} as const;

type DocsLinkProps = PropsWithChildren<{
    onOpen: () => void;
    tone: keyof typeof TONES;
}>;

/** A name on a page of the documentation that opens its own page. */
export function DocsLink({ children, onOpen, tone }: DocsLinkProps) {
    return (
        <Button
            className={cn('h-auto min-w-0 justify-start px-0', TONES[tone])}
            onClick={onOpen}
            size="sm"
            variant="link"
        >
            <span className="truncate">{children}</span>
        </Button>
    );
}
