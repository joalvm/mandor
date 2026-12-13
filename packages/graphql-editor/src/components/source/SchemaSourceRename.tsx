import { useMessages } from '@mandor/i18n';
import { bridge, useFailureToast } from '@mandor/shell';
import { InlineNameInput } from '@mandor/ui';

import { changeSavedSchemas } from '../../lib/change-saved-schemas.js';

type SchemaSourceRenameProps = {
    /** The schema being renamed; `null` while nobody renames it. */
    chosen: { name: string; schemaId: string | undefined; workspaceId: string } | null;
    onDone: () => void;
};

/**
 * The field the chosen schema of the workspace is renamed in, where its menu stood. An empty
 * name or the same one leaves it as it was; every request that reads it shows the new one.
 */
export function SchemaSourceRename({ chosen, onDone }: SchemaSourceRenameProps) {
    const labels = useMessages('graphql');
    const fail = useFailureToast();

    if (chosen?.schemaId === undefined) {
        return null;
    }

    const { name, schemaId, workspaceId } = chosen;

    return (
        <InlineNameInput
            autoFocus
            label={labels('sourceRenameField')}
            onCancel={onDone}
            onCommit={(typed) => {
                const next = typed.trim();

                if (next !== '' && next !== name) {
                    changeSavedSchemas(
                        bridge.savedGraphqlSchemas.rename({
                            id: schemaId,
                            name: next,
                            workspaceId,
                        }),
                        fail,
                    );
                }

                onDone();

                return true;
            }}
            value={name}
        />
    );
}
