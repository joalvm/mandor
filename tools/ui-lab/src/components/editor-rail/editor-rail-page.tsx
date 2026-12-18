import { ApiTable } from '../../pieces/api-table.js';
import { Demo } from '../../pieces/demo.js';
import { DocPage } from '../../pieces/doc-page.js';
import { DocSection } from '../../pieces/doc-section.js';
import { AnchosDemo } from './anchos.js';
import anchosCode from './anchos.tsx?raw';
import { BajoDemo } from './bajo.js';
import bajoCode from './bajo.tsx?raw';

const RAIL_API = [
    { name: 'label', type: 'string', note: 'El nombre de la barra para el lector.' },
    { name: 'children', type: 'ReactNode', note: 'Los botones, la regla y el botón de enviar.' },
] as const;

const PROVIDER_API = [
    {
        name: 'side',
        type: "'left' | 'right'",
        def: "'right'",
        note: 'El borde físico del editor donde van todas las barras de debajo; nunca sigue el sentido de la escritura.',
    },
    {
        name: 'labels',
        type: '{ moveLeft, moveRight, settings }',
        note: 'Las palabras del menú de clic derecho.',
    },
    {
        name: 'onMove / onSettings',
        type: '(side) => void / () => void',
        note: 'Lo que hace cada línea del menú. Sin proveedor la barra va a la derecha y no tiene menú.',
    },
] as const;

const BUTTON_API = [
    { name: 'icon / label', type: 'IconName / string', note: 'El glifo y el nombre accesible.' },
    {
        name: 'active',
        type: 'boolean',
        note: 'Solo para lo que se enciende: pone aria-pressed. Una acción simple no lo lleva.',
    },
    { name: 'detail', type: 'string', note: 'Qué hace ahora, bajo el nombre en el tooltip.' },
    { name: 'shortcut', type: 'string', note: 'Teclas unidas con +, dibujadas como teclas.' },
] as const;

const PALETTE_API = [
    {
        name: 'groups',
        type: '{ label, options: { icon, label, value }[] }[]',
        note: 'Listas separadas por una línea.',
    },
    { name: 'value / onValueChange', type: 'string / (value) => void', note: 'La opción elegida.' },
    {
        name: 'icon',
        type: 'IconName',
        note: 'El glifo de la opción elegida: el botón muestra la elección.',
    },
] as const;

/** La columna de botones junto a un editor. */
export function EditorRailPage() {
    return (
        <DocPage
            lead="Los controles de un editor, en una columna de botones a su lado. Mide según el ancho
                del panel (28, 32 o 36 px de botón), baja a su propio ritmo y nunca hace de pestaña:
                lo que se enciende lo dice con relleno."
            title="EditorRail"
        >
            <Demo
                code={anchosCode}
                heading="Tres anchos, dos lados"
                intent="300, 480 y 900 px, a la derecha y a la izquierda. Mira el velo que sigue al puntero, el tooltip hacia el editor y la paleta."
            >
                <AnchosDemo />
            </Demo>
            <Demo
                code={bajoCode}
                heading="Editor bajo"
                intent="Cinco acciones en 160 px: el envío queda arriba fijo y el resto se recorre con las flechas."
            >
                <BajoDemo />
            </Demo>
            <DocSection heading="API" intent="Un solo conjunto de piezas para las dos apps.">
                <ApiTable caption="Props de EditorRail" rows={RAIL_API} />
                <ApiTable caption="Props de EditorRailProvider" rows={PROVIDER_API} />
                <ApiTable caption="Props de EditorRailButton" rows={BUTTON_API} />
                <ApiTable caption="Props de EditorRailPalette" rows={PALETTE_API} />
            </DocSection>
        </DocPage>
    );
}
