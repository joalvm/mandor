import { MessagesProvider } from '@mandor/i18n';
import {
    KeyValueJson,
    KeyValueJsonActions,
    KeyValueJsonText,
    KeyValueTable,
    keyValueLinesOf,
    requestLinesOf,
    usePairsView,
    type KeyValueColumns,
} from '@mandor/env';
import type { RequestLine } from '@mandor/schema';
import { EditorRail, EditorRailFrame } from '@mandor/ui';
import { useState, type ReactNode } from 'react';

/** Las filas del ejemplo completo: listas, un objeto, un índice, un texto y filas apagadas. */
const INICIALES: readonly RequestLine[] = [
    { description: 'Página actual', enabled: true, key: 'page', value: '1' },
    { enabled: true, key: 'limit', value: '{{limit}}' },
    { enabled: true, key: 'status', value: 'active' },
    { description: 'Los cerrados', enabled: false, key: 'status', value: 'closed' },
    { enabled: true, key: 'tag', value: 'a' },
    { enabled: true, key: 'tag', value: 'b' },
    { enabled: true, key: 'filter[date][from]', value: '2026-01-01' },
    { enabled: false, key: 'filter[date][to]', value: '' },
    { enabled: true, key: 'item[0][id]', value: '1' },
    { enabled: true, key: 'item[1][id]', value: '2' },
    { enabled: true, key: 'zip', meta: { type: 'string' }, value: '0123' },
    { enabled: false, key: 'sort', value: '-date' },
];

const RECURSO = 'ui-lab:key-value-json';
const TABLA = 'params';

type VistaProps = {
    lines: readonly RequestLine[];
    onLinesChange: (lines: readonly RequestLine[]) => void;
    onVista: (view: 'json' | 'rows') => void;
};

/** Las filas, con la puerta de la barra al JSON. */
function Filas({ lines, onLinesChange, onVista }: VistaProps) {
    const [columns, setColumns] = useState<KeyValueColumns>({ description: true, value: true });

    return (
        <KeyValueTable
            columns={columns}
            environment={undefined}
            lines={keyValueLinesOf(lines)}
            onColumnsChange={setColumns}
            onLinesChange={(next) => {
                onLinesChange(requestLinesOf(next, lines));
            }}
            onOpenJson={() => {
                onVista('json');
            }}
            onVariablesChange={() => undefined}
            title="Parámetros de consulta"
            typed
        />
    );
}

/** Las mismas filas dichas como un objeto, con la barra del editor al lado. */
function Json({ lines, onLinesChange, onVista }: VistaProps) {
    return (
        <div className="h-96">
            <KeyValueJson
                environment={undefined}
                lines={lines}
                onClose={() => {
                    onVista('rows');
                }}
                onLinesChange={onLinesChange}
                onVariablesChange={() => undefined}
                resource={RECURSO}
                table={TABLA}
                title="Parámetros de consulta"
            >
                <EditorRailFrame>
                    <KeyValueJsonText />
                    <EditorRail label="Acciones del editor">
                        <KeyValueJsonActions />
                    </EditorRail>
                </EditorRailFrame>
            </KeyValueJson>
        </div>
    );
}

const VISTAS = { json: Json, rows: Filas } as const;

/**
 * Las mismas filas de una lista de parámetros, vistas como tabla o como JSON. Las filas mandan:
 * lo que se escribe en el texto las reescribe en el momento, y un texto a medias las deja como
 * estaban y dice, al pie, cuál es el que se usa. El texto no se pierde al ir y volver.
 */
export function JsonDemo(): ReactNode {
    const [lines, setLines] = useState(INICIALES);
    const [vista, setVista] = usePairsView(RECURSO, TABLA, 'rows');
    const Vista = VISTAS[vista];

    return (
        <MessagesProvider preferences={{ language: 'es' }}>
            <Vista lines={lines} onLinesChange={setLines} onVista={setVista} />
        </MessagesProvider>
    );
}
