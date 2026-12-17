import { literalQueryText, scanTemplate, type TemplateSegment } from '@mandor/schema';

import type { DataPart } from './curl-body-part.js';

/**
 * A piece of the body: text to send, or the path of a file curl would read. `query` is the text
 * as query rows read it, when that is not the text itself: `-G` moves it there.
 */
export type DataPiece =
    | { kind: 'text'; text: string; json: boolean; query?: string }
    | { kind: 'file'; path: string; json: boolean };

/** A literal stretch, encoded; a placeholder as it was written, or it would stop being one. */
function encodedSegment(segment: TemplateSegment): string {
    if (segment.kind === 'variable') {
        return `{{${segment.name}}}`;
    }

    return encodeURIComponent(segment.text);
}

function encodeTemplate(text: string): string {
    return scanTemplate(text).map(encodedSegment).join('');
}

function named(name: string, content: string): string {
    return name === '' ? content : `${name}=${content}`;
}

/** The content as a row holds it: what would cut it into another row or name is escaped. */
function rowText(name: string, content: string): string {
    const value = literalQueryText(content).replaceAll('&', '%26');

    return name === '' ? value.replaceAll('=', '%3D') : value;
}

function encodedPiece(name: string, content: string): DataPiece {
    return {
        kind: 'text',
        text: named(name, encodeTemplate(content)),
        json: false,
        query: named(name, rowText(name, content)),
    };
}

/**
 * `--data-urlencode` takes `content`, `=content`, `name=content`, `@file` or `name@file`; the
 * equals sign wins, as in curl. The name is not encoded: curl expects it encoded already.
 */
function urlencodePiece(value: string): DataPiece {
    const equals = value.indexOf('=');
    const at = value.indexOf('@');

    if (equals >= 0) {
        return encodedPiece(value.slice(0, equals), value.slice(equals + 1));
    }

    if (at >= 0) {
        return { kind: 'file', path: value.slice(at + 1), json: false };
    }

    return encodedPiece('', value);
}

/** A value that names a file after `@`, or else the text to send. */
function fileOrText(value: string, json: boolean): DataPiece {
    if (value.startsWith('@')) {
        return { kind: 'file', path: value.slice(1), json };
    }

    return { kind: 'text', text: value, json };
}

/** How each data option reads its value. `--data-raw` has no `@`; `--json` sends JSON. */
const PIECE_OF_KIND: Readonly<Record<DataPart['kind'], (value: string) => DataPiece>> = {
    data: (value) => fileOrText(value, false),
    binary: (value) => fileOrText(value, false),
    json: (value) => fileOrText(value, true),
    raw: (value) => ({ kind: 'text', text: value, json: false }),
    urlencode: urlencodePiece,
};

/** What one data option sends. */
export function dataPieceOf(part: DataPart): DataPiece {
    return PIECE_OF_KIND[part.kind](part.value);
}
