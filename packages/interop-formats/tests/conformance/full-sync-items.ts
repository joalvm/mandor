import type { CollectionItem } from '@mandor/schema';

import {
    AUTHS,
    fullLine,
    line,
    sampleLines,
    script,
    SETTINGS,
    SETTINGS_AUTO,
    SETTINGS_OLD,
} from './support/sample-parts.js';

const COOKIE = {
    name: 'sesion',
    value: 'abc123',
    domain: 'tienda.test',
    path: '/',
    expires: '2030-01-01T00:00:00.000Z',
    httpOnly: true,
    secure: true,
} as const;

/** A saved response with all it can say, and the overrides of the request it answers. */
const EXAMPLE_FULL = {
    name: 'Pedido creado',
    status: '201',
    contentType: 'application/json',
    body: '{"id":42,"estado":"nuevo"}',
    headers: [
        ['X-Request-Id', 'abc'],
        ['Location', '/pedidos/42'],
    ],
    cookies: [
        { ...COOKIE, sameSite: 'strict' },
        { ...COOKIE, name: 'idioma', httpOnly: false, secure: false, sameSite: 'lax' },
        { ...COOKIE, name: 'tema', sameSite: 'none' },
    ],
    request: {
        query: sampleLines('ejq'),
        headers: sampleLines('ejh'),
        pathParams: [fullLine('id', 'integer')],
        body: { type: 'urlencoded', fields: sampleLines('eju') },
        graphql: { query: '{ pedidos { id } }', variables: '{"a":1}', operationName: 'Pedidos' },
        auth: AUTHS.digest,
        settings: SETTINGS,
        description: 'El pedido que produjo esta respuesta.',
    },
    schema: '{"type":"object","properties":{"id":{"type":"integer"}}}',
} as const;

const EXAMPLE_ERROR = {
    name: 'Falta el cliente',
    status: '422',
    contentType: 'text/plain',
    body: 'cliente requerido',
} as const;

/** The overrides of an example can change the body to any kind a request has. */
function exampleWithBody(name: string, body: Record<string, unknown>): Record<string, unknown> {
    return { name, status: '200', contentType: 'application/json', body: '{}', request: { body } };
}

const EXAMPLES_BY_BODY = [
    exampleWithBody('Sin cuerpo', { type: 'none' }),
    exampleWithBody('Con json', { type: 'json', content: '{"a":1}' }),
    exampleWithBody('Con texto', { type: 'text', content: 'hola' }),
    exampleWithBody('Con xml', { type: 'xml', content: '<a/>' }),
    exampleWithBody('Con formulario', {
        type: 'form',
        fields: [
            { ...line('nombre', 'Ana'), kind: 'text' },
            { ...line('foto', 'adjuntos/foto.png'), kind: 'file' },
            { ...fullLine('nota', 'string'), kind: 'text' },
        ],
    }),
    exampleWithBody('Con binario', { type: 'binary', file: 'adjuntos/datos.bin' }),
];

const FULL_REQUEST: CollectionItem = {
    kind: 'request',
    name: 'crear-pedido',
    tags: ['pedidos', 'escritura'],
    body: {
        method: 'POST',
        url: '{{baseUrl}}/pedidos/:id?fuente=web',
        query: sampleLines('q'),
        headers: [...sampleLines('h'), line('Content-Type', 'application/json')],
        pathParams: [...sampleLines('p'), line('id', '42', { description: 'El pedido' })],
        body: { type: 'json', content: '{"cliente":"Ñandú","total":12.5}' },
        bodySchema: '{"type":"object","properties":{"cliente":{"type":"string"}}}',
        examples: [EXAMPLE_FULL, EXAMPLE_ERROR, ...EXAMPLES_BY_BODY],
        settings: SETTINGS,
        description: 'Crea un pedido.\n\nSegundo párrafo con **markdown** y `código`.',
        auth: AUTHS.bearer,
        scripts: {
            onBeforeRequest: script("mandor.variables.set('t', Date.now());", true),
            onResponse: script('mandor.test("creado", () => true);', false),
        },
    },
};

const LIST_REQUEST: CollectionItem = {
    kind: 'request',
    name: 'listar-pedidos',
    tags: [],
    body: { method: 'GET', url: '{{baseUrl}}/pedidos', settings: SETTINGS_OLD },
};

const DELETE_REQUEST: CollectionItem = {
    kind: 'request',
    name: 'borrar-pedido',
    tags: ['pedidos'],
    body: { method: 'DELETE', url: '{{baseUrl}}/pedidos/42', settings: SETTINGS_AUTO },
};

function requestOf(name: string, body: Record<string, unknown>): CollectionItem {
    return {
        kind: 'request',
        name,
        tags: [],
        body: { method: 'POST', url: '{{baseUrl}}/x', ...body },
    };
}

/** One request per kind of body, the parts of a form of both kinds included. */
const BODY_ITEMS: readonly CollectionItem[] = [
    requestOf('cuerpo-ninguno', { body: { type: 'none' } }),
    requestOf('cuerpo-json', { body: { type: 'json', content: '{"a":[1,2,{"b":null}]}' } }),
    requestOf('cuerpo-texto', { body: { type: 'text', content: 'línea uno\nlínea dos\n' } }),
    requestOf('cuerpo-xml', { body: { type: 'xml', content: '<pedido id="1"><linea/></pedido>' } }),
    requestOf('cuerpo-urlencoded', { body: { type: 'urlencoded', fields: sampleLines('u') } }),
    requestOf('cuerpo-multipart', {
        body: {
            type: 'form',
            fields: [
                { ...line('nombre', 'Ana'), kind: 'text' },
                { ...line('foto', 'adjuntos/foto.png'), kind: 'file' },
                { ...fullLine('nota', 'string'), kind: 'text' },
            ],
        },
    }),
    requestOf('cuerpo-binario', { body: { type: 'binary', file: 'adjuntos/datos.bin' } }),
];

/** One request per way to authenticate, each with the auth it says. */
const AUTH_ITEMS: readonly CollectionItem[] = Object.entries(AUTHS).map(([name, auth]) =>
    requestOf(`auth-${name}`, { method: 'GET', auth }),
);

const GRAPHQL_REQUEST: CollectionItem = {
    kind: 'graphql',
    name: 'consulta-pedidos',
    tags: ['graphql'],
    body: {
        url: '{{baseUrl}}/graphql',
        query: sampleLines('gq'),
        headers: sampleLines('gh'),
        pathParams: sampleLines('gp'),
        graphql: {
            query: 'query Pedidos($n: Int) { pedidos(first: $n) { id estado } }',
            variables: '{"n":5}',
            operationName: 'Pedidos',
        },
        schema: 'tienda',
        examples: [EXAMPLE_FULL],
        settings: SETTINGS,
        description: 'Los pedidos, por GraphQL.',
        auth: AUTHS.bearer,
        scripts: {
            onBeforeRequest: script('mandor.variables.set("g", 1);', false),
            onResponse: script('// después de la consulta', true),
        },
    },
};

const GRAPHQL_BARE: CollectionItem = {
    kind: 'graphql',
    name: 'consulta-sin-nombre',
    tags: [],
    body: { url: '{{baseUrl}}/graphql', graphql: { query: '{ __typename }', variables: '' } },
};

export const SYNC_ITEMS = {
    top: [FULL_REQUEST, LIST_REQUEST],
    bodies: BODY_ITEMS,
    auths: AUTH_ITEMS,
    graphql: [GRAPHQL_REQUEST, GRAPHQL_BARE, DELETE_REQUEST],
} as const;
