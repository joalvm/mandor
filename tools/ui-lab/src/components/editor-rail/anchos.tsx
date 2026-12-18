import {
    EditorRail,
    EditorRailButton,
    EditorRailFrame,
    EditorRailPalette,
    EditorRailProvider,
    EditorRailRule,
    EditorRailSend,
    Textarea,
    type RailSide,
} from '@mandor/ui';
import { useState } from 'react';

const TIPOS = [
    {
        label: 'Texto',
        options: [
            { icon: 'json', label: 'JSON', value: 'json' },
            { icon: 'text', label: 'Texto', value: 'text' },
        ],
    },
    {
        label: 'Formularios',
        options: [
            { icon: 'form', label: 'Formulario', value: 'form' },
            { icon: 'urlencoded', label: 'URL codificada', value: 'urlencoded' },
        ],
    },
    { label: 'Sin cuerpo', options: [{ icon: 'none', label: 'Ninguno', value: 'none' }] },
] as const;

const ICONO_DEL_TIPO = {
    form: 'form',
    json: 'json',
    none: 'none',
    text: 'text',
    urlencoded: 'urlencoded',
} as const;

type TipoDeCuerpo = keyof typeof ICONO_DEL_TIPO;

function esTipo(valor: string): valor is TipoDeCuerpo {
    return valor in ICONO_DEL_TIPO;
}

/** Un editor de mentira: lo que importa es el ancho del panel, que manda en la barra. */
function Texto({ ancho }: { ancho: number }) {
    const [texto, setTexto] = useState(`{
  "panel": ${String(ancho)}
}`);

    return (
        <Textarea
            className="h-full border-0"
            label={`Texto de ${String(ancho)} px`}
            mono
            onValueChange={setTexto}
            value={texto}
        />
    );
}

type BarraProps = { ancho: number; side: RailSide };

/** La barra completa: enviar, una paleta, una acción, un interruptor y la regla entre los grupos. */
function Barra({ ancho }: { ancho: number }) {
    const [tipo, setTipo] = useState<TipoDeCuerpo>('json');
    const [ajuste, setAjuste] = useState(false);

    return (
        <EditorRail label={`Acciones del editor de ${String(ancho)} px`}>
            <EditorRailSend label="Enviar" onClick={() => undefined} shortcut="Ctrl+Enter" />
            <EditorRailPalette
                detail={tipo}
                groups={TIPOS}
                icon={ICONO_DEL_TIPO[tipo]}
                label="Tipo"
                onValueChange={(valor) => {
                    if (esTipo(valor)) {
                        setTipo(valor);
                    }
                }}
                value={tipo}
            />
            <EditorRailRule />
            <EditorRailButton icon="format" label="Dar formato" shortcut="Shift+Alt+F" />
            <EditorRailButton
                active={ajuste}
                icon="wrap-text"
                label="Ajustar líneas"
                onClick={() => {
                    setAjuste((actual) => !actual);
                }}
            />
            <EditorRailButton active icon="docs" label="Documentación" />
        </EditorRail>
    );
}

/** Un panel de un ancho dado con la barra a un lado: la barra mide según este ancho. */
function Panel({ ancho, side }: BarraProps) {
    return (
        <div className="flex flex-col gap-1">
            <span className="text-xs text-text-secondary">
                {`${String(ancho)} px, a la ${side === 'right' ? 'derecha' : 'izquierda'}`}
            </span>
            <div
                className="h-56 overflow-hidden rounded-card border border-border-subtle bg-surface-card"
                style={{ width: ancho }}
            >
                <EditorRailProvider
                    labels={{
                        moveLeft: 'Mover a la izquierda',
                        moveRight: 'Mover a la derecha',
                        settings: 'Ajustes del editor…',
                    }}
                    onMove={() => undefined}
                    onSettings={() => undefined}
                    side={side}
                >
                    <EditorRailFrame>
                        <Texto ancho={ancho} />
                        <Barra ancho={ancho} />
                    </EditorRailFrame>
                </EditorRailProvider>
            </div>
        </div>
    );
}

const ANCHOS = [300, 480, 900] as const;
const LADOS = ['right', 'left'] as const;

/**
 * La misma barra en tres anchos de panel y a los dos lados. El botón de enviar, la paleta, el
 * interruptor encendido y la regla entre grupos están en todas.
 */
export function AnchosDemo() {
    return (
        <div className="flex flex-col gap-gap-section">
            {LADOS.map((lado) => (
                <div className="flex flex-wrap items-start gap-6" key={lado}>
                    {ANCHOS.map((ancho) => (
                        <Panel ancho={ancho} key={ancho} side={lado} />
                    ))}
                </div>
            ))}
        </div>
    );
}
