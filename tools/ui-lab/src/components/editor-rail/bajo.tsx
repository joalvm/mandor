import {
    EditorRail,
    EditorRailButton,
    EditorRailFrame,
    EditorRailRule,
    EditorRailSend,
    Textarea,
} from '@mandor/ui';

/**
 * Un editor de 160 px con cinco acciones: no caben. El botón de enviar queda fijo arriba, el resto
 * se desplaza con las flechas y sin barra de desplazamiento, y el foco no se pierde al quitar una acción.
 */
export function BajoDemo() {
    return (
        <div className="h-40 w-96 overflow-hidden rounded-card border border-border-subtle bg-surface-card">
            <EditorRailFrame>
                <Textarea
                    className="h-full border-0"
                    label="Editor bajo"
                    mono
                    onValueChange={() => undefined}
                    value="Cinco acciones en 160 px"
                />
                <EditorRail label="Acciones del editor bajo">
                    <EditorRailSend
                        label="Enviar"
                        onClick={() => undefined}
                        shortcut="Ctrl+Enter"
                    />
                    <EditorRailButton icon="format" label="Dar formato" />
                    <EditorRailButton icon="wrap-text" label="Ajustar líneas" />
                    <EditorRailRule />
                    <EditorRailButton icon="generate" label="Generar" />
                    <EditorRailButton icon="docs" label="Documentación" />
                </EditorRail>
            </EditorRailFrame>
        </div>
    );
}
