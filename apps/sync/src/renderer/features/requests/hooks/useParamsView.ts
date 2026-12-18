import { usePairsView, type PairsView } from '@mandor/env';
import { usePreferenceValue } from '@mandor/prefs';

/**
 * The view a table of pairs of a request is open in: the one the person picked for it, and until
 * then the one the setting of the window opens the params with.
 */
export function useParamsView(
    resource: string,
    table: string,
): [PairsView, (view: PairsView) => void] {
    return usePairsView(resource, table, usePreferenceValue('editor.paramsView'));
}
