import { useMessages } from '@mandor/i18n';
import { bridge, useFailureToast } from '@mandor/shell';
import { Menu, MenuButton, MenuContent, MenuItem, MenuSeparator } from '@mandor/ui';

import { changeSavedSchemas } from '../../lib/change-saved-schemas.js';
import { SavedSchemaItems } from './SavedSchemaItems.js';

type SchemaSourceMenuProps = {
    /** The source the request reads, named; `null` while its name is being typed. */
    chosen: { name: string; schemaId: string | undefined; workspaceId: string } | null;
    onChoose: (schemaId: string | undefined) => void;
};

/**
 * The menu of the sources a request can read its schema from: its server, each schema of the
 * workspace, and a file to import as one more. The import is chosen as soon as it lands.
 */
export function SchemaSourceMenu({ chosen, onChoose }: SchemaSourceMenuProps) {
    const labels = useMessages('graphql');
    const fail = useFailureToast();

    if (chosen === null) {
        return null;
    }

    const { name, schemaId, workspaceId } = chosen;

    return (
        <Menu checkable>
            <MenuButton
                icon="schema"
                label={schemaId === undefined ? labels('sourceIntrospection') : name}
                variant="secondary"
            />
            <MenuContent>
                <MenuItem
                    checked={schemaId === undefined}
                    onSelect={() => {
                        onChoose(undefined);
                    }}
                >
                    {labels('sourceIntrospection')}
                </MenuItem>
                <SavedSchemaItems chosen={schemaId} onChoose={onChoose} workspaceId={workspaceId} />
                <MenuSeparator />
                <MenuItem
                    onSelect={() => {
                        changeSavedSchemas(
                            bridge.savedGraphqlSchemas.import({ workspaceId }),
                            fail,
                            (entry) => {
                                if (entry !== null) {
                                    onChoose(entry.id);
                                }
                            },
                        );
                    }}
                >
                    {labels('sourceImport')}
                </MenuItem>
            </MenuContent>
        </Menu>
    );
}
