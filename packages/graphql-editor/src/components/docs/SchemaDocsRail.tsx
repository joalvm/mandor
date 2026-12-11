import { useMessages } from '@mandor/i18n';
import { PaneRail } from '@mandor/ui';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

/**
 * The documentation folded to its name beside the editors, the way Postman folds its explorer:
 * the query takes the width, and the documentation is one click away all along the edge.
 */
export function SchemaDocsRail() {
    const labels = useMessages('graphql');
    const { docs } = useGraphqlEditor();

    if (docs.open) {
        return null;
    }

    return <PaneRail label={labels('docs')} onOpen={docs.toggle} />;
}
