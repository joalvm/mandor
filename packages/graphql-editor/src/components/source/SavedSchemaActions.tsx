import { useMessages } from '@mandor/i18n';
import { bridge, useFailureToast } from '@mandor/shell';
import { ConfirmDialog, IconButton } from '@mandor/ui';
import { useState } from 'react';

import { changeSavedSchemas } from '../../lib/change-saved-schemas.js';

type SavedSchemaActionsProps = {
    /** The schema of the workspace the request reads and that is still there; `null`: none. */
    chosen: { name: string; schemaId: string | undefined; workspaceId: string } | null;
    onChoose: (schemaId: string | undefined) => void;
    onRename: () => void;
};

/**
 * Replace from a file, rename and delete, beside the menu, for the schema the request reads.
 * Deleting asks first: every request that reads it loses it.
 */
export function SavedSchemaActions({ chosen, onChoose, onRename }: SavedSchemaActionsProps) {
    const labels = useMessages('graphql');
    const fail = useFailureToast();
    const [deleting, setDeleting] = useState(false);

    if (chosen?.schemaId === undefined) {
        return null;
    }

    const { name, schemaId, workspaceId } = chosen;

    return (
        <>
            <IconButton
                icon="import"
                label={labels('sourceReplace')}
                onClick={() => {
                    changeSavedSchemas(
                        bridge.savedGraphqlSchemas.import({ replaceId: schemaId, workspaceId }),
                        fail,
                    );
                }}
                size="sm"
            />
            <IconButton icon="rename" label={labels('sourceRename')} onClick={onRename} size="sm" />
            <IconButton
                icon="delete"
                label={labels('sourceDelete')}
                onClick={() => {
                    setDeleting(true);
                }}
                size="sm"
            />
            {/* modal-policy: irreversible-confirmation */}
            <ConfirmDialog
                cancelLabel={labels('sourceCancel')}
                confirmLabel={labels('sourceDeleteConfirm')}
                description={labels('sourceDeleteDescription')}
                onCancel={() => {
                    setDeleting(false);
                }}
                onConfirm={() => {
                    setDeleting(false);
                    // The request it was deleted from goes back to its server; the others say it is gone.
                    changeSavedSchemas(
                        bridge.savedGraphqlSchemas.delete({ id: schemaId, workspaceId }),
                        fail,
                        () => {
                            onChoose(undefined);
                        },
                    );
                }}
                onOpenChange={setDeleting}
                open={deleting}
                title={labels('sourceDeleteTitle', { name })}
            />
        </>
    );
}
