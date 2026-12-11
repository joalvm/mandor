import { ChevronRightIcon } from '@mandor/icons';

type PaneRailProps = {
    label: string;
    onOpen: () => void;
};

const RAIL = [
    'flex h-full w-control shrink-0 cursor-pointer flex-col items-center gap-gap-control',
    'border-0 border-e border-border-subtle bg-transparent py-pad-control',
    'text-xs text-text-secondary',
    'hover:text-text-primary hover:veil',
].join(' ');

/**
 * A half of a split folded to its name at the start edge, the way Postman folds its schema
 * explorer: a thin column that opens it again from anywhere along it. The chevron at its top says
 * which way the half comes back, and the name reads up the column, so a folded half still says
 * what it holds.
 */
export function PaneRail({ label, onOpen }: PaneRailProps) {
    return (
        <button
            aria-expanded={false}
            className={RAIL}
            data-focus-frame=""
            data-part="pane-rail"
            onClick={onOpen}
            type="button"
        >
            <ChevronRightIcon size="sm" />
            <span className="mt-auto truncate writing-sideways" data-part="pane-rail-label">
                {label}
            </span>
        </button>
    );
}
