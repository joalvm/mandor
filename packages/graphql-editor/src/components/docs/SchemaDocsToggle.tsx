import { useMessages } from '@mandor/i18n';
import { IconButton } from '@mandor/ui';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

/** Opens and closes the documentation beside the editors; lit while it is open. */
export function SchemaDocsToggle() {
    const labels = useMessages('graphql');
    const { docs } = useGraphqlEditor();

    return (
        <IconButton active={docs.open} icon="doc" label={labels('docs')} onClick={docs.toggle} />
    );
}
