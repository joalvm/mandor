import { parseConnection, type Connection } from '@mandor/schema';
import { dropOriginState, shellStore } from '@mandor/shell';
import { editorAt, settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SettingsParamsSection } from '../../../../src/renderer/features/connections/components/dialog/SettingsParamsSection.js';
import { SettingsSectionMark } from '../../../../src/renderer/features/connections/components/dialog/SettingsSectionMarks.js';
import type { ConnectionWrite } from '../../../../src/renderer/features/connections/lib/pending-connection-write.js';
import { AppProviders } from '../../support/app-providers.js';

const MARK = 'Unfinished JSON: the last valid params are used';
const WORKSPACE = 'events';

function connectionOf(): Connection {
    return parseConnection({
        environmentId: null,
        headers: [],
        id: 'gateway',
        name: 'Gateway',
        params: [{ enabled: true, key: 'room', value: '1' }],
        transport: 'websocket',
        url: 'wss://gateway.example/socket',
    });
}

/** The entries of two sections of the dialog beside the params section that writes the draft. */
function Owner() {
    const [connection, setConnection] = useState(connectionOf);

    function write(changes: ConnectionWrite): void {
        setConnection((current) => ({ ...current, ...changes }));
    }

    return (
        <>
            <p aria-label="Params entry">
                <SettingsSectionMark
                    connection={connection}
                    section="params"
                    workspaceId={WORKSPACE}
                />
            </p>
            <p aria-label="Headers entry">
                <SettingsSectionMark
                    connection={connection}
                    section="headers"
                    workspaceId={WORKSPACE}
                />
            </p>
            <SettingsParamsSection
                connection={connection}
                environment={undefined}
                onConnectionChange={write}
                onVariablesChange={() => undefined}
                workspaceId={WORKSPACE}
            />
        </>
    );
}

function marked(entry: string): boolean {
    return within(screen.getByLabelText(entry)).queryByRole('img', { name: MARK }) !== null;
}

beforeEach(() => {
    window.localStorage.clear();
});

afterEach(async () => {
    await settleEditorRuntime();
    cleanup();
    shellStore.getState().reset();
    dropOriginState();
    window.localStorage.clear();
});

describe('what the entry of a section of the settings dialog says beside its name', () => {
    it('says nothing while the params are read, and nothing at all on a section with no mark', () => {
        render(<Owner />, { wrapper: AppProviders });

        expect(marked('Params entry')).toBe(false);
        expect(marked('Headers entry')).toBe(false);
    });

    it('points at Params while its JSON cannot be read, never at another section, and stops once it can', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": 2, "page": ');

        expect(marked('Params entry')).toBe(true);
        expect(marked('Headers entry')).toBe(false);

        (await editorAt(0)).typeOver('{"room": 2, "page": 3}');

        expect(marked('Params entry')).toBe(false);
    });
});
