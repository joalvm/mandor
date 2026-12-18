import { useResourceSection } from '@mandor/shell';

/** How a table of pairs is shown: its rows, or the JSON they say. */
export type PairsView = 'json' | 'rows';

const VIEWS: readonly PairsView[] = ['rows', 'json'];

function viewOf(word: string): PairsView | undefined {
    return VIEWS.find((view) => view === word);
}

/**
 * The view a table of one resource is open in, kept with the resource and under the name of the
 * table, so the request and its other tables each remember theirs for as long as it is open.
 * Until the person picks one it is the one `opening` names, which is a word a setting holds: a
 * word that is no view opens the rows. What was kept and is no view goes back to the same one.
 */
export function usePairsView(
    resource: string,
    table: string,
    opening: string,
): [PairsView, (view: PairsView) => void] {
    const fallback = viewOf(opening) ?? 'rows';
    const [kept, keep] = useResourceSection(resource, fallback, `${table}-view`);

    return [viewOf(kept) ?? fallback, keep];
}
