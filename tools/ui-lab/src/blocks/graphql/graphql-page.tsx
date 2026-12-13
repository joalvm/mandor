import { DocPage } from '../../pieces/doc-page.js';
import { Demo } from '../../pieces/demo.js';
import editorCode from './editor.tsx?raw';
import { GraphqlEditorDemo } from './editor.js';

/** El bloque GraphQL: el editor que comparten las dos apps, con su documentación. */
export function GraphqlPage() {
    return (
        <DocPage
            lead="La query se escribe a mano, con el autocompletado y la validación del esquema; la documentación se abre a la izquierda, como en GraphiQL, sin salir del editor."
            title="GraphQL"
        >
            <Demo
                code={editorCode}
                heading="El editor"
                intent="Abre la documentación desde la cabecera: busca un tipo o un campo y recorre el esquema por la ruta."
            >
                <GraphqlEditorDemo />
            </Demo>
        </DocPage>
    );
}
