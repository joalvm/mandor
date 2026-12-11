import { ItemBody, ItemExampleMark, ItemMark, ItemStatus } from '@mandor/collections';

import { ExampleStatusMark } from './components/examples/ExampleStatusMark.js';
import { RequestDraftMark } from './components/panel/RequestDraftMark.js';
import { RequestMethodMark } from './components/panel/RequestMethodMark.js';
import { RequestPanel } from './components/panel/RequestPanel.js';

/**
 * What a request of any kind shows of itself, in the tree and in its tab: its mark, the status of
 * its examples, the panel and whether a draft waits. The kinds differ in what they send, not in
 * how they are drawn, so both declare these same parts.
 */
export function RequestItemParts() {
    return (
        <>
            <ItemMark>
                <RequestMethodMark />
            </ItemMark>
            <ItemExampleMark>
                <ExampleStatusMark />
            </ItemExampleMark>
            <ItemBody>
                <RequestPanel />
            </ItemBody>
            <ItemStatus>
                <RequestDraftMark />
            </ItemStatus>
        </>
    );
}
