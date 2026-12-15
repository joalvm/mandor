import { useMessages } from '@mandor/i18n';

type ActivityDroppedProps = {
    /** How many entries the buffer let go of: the number the list owes saying out loud. */
    count: number;
};

/**
 * The line that opens the timeline once the buffer let go of old events: how many are no longer
 * kept, so a list that begins later than the connection did is never read as the whole of it.
 * It is a note over the list, not a row of it: nothing selects it, and neither the search nor the
 * filters of the head reach it.
 */
export function ActivityDropped({ count }: ActivityDroppedProps) {
    const messages = useMessages('connections');

    if (count <= 0) {
        return null;
    }

    return (
        <p
            className="flex h-section shrink-0 items-center border-b border-border-subtle px-pad-panel text-xs text-text-secondary tabular-nums"
            data-part="activity-dropped"
        >
            {messages('activityDropped', { count })}
        </p>
    );
}
