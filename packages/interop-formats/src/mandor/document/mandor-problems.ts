import { isMap, isNode, isScalar, LineCounter, parseDocument, type Document } from 'yaml';

/** What is wrong in one place of a workspace file: the field, what is wrong with it and where it is. */
export type MandorProblem = {
    /** The keys down to the field, dotted: `collections.0.items.2.body.method`; empty for the file itself. */
    path: string;
    message: string;
    /** From 1: the line the field starts on, or its nearest parent when the field is missing. */
    line: number;
    /** From 1: the column on that line. */
    column: number;
};

/**
 * What a validator says of a field, as zod does: the path to it and what is wrong. A problem
 * with the key itself, like a key nobody lists, is told `atKey`: it is the key that is pointed at.
 */
type Issue = { path: readonly PropertyKey[]; message: string; atKey?: boolean };

/** The mark some editors put before the text: it takes no column, so the positions leave it out. */
const LEADING_MARK = /^\uFEFF/u;

/** The offset a node starts at, when the document placed it. */
function startOf(node: unknown): number | undefined {
    return isNode(node) ? node.range?.[0] : undefined;
}

/** The offset the key at the end of a path starts at, when its holder is a map the document placed. */
function keyStartOf(document: Document, path: readonly PropertyKey[]): number | undefined {
    const holder = document.getIn(path.slice(0, -1), true);
    const name = String(path.at(-1));

    if (!isMap(holder)) {
        return undefined;
    }

    return startOf(
        holder.items.find(({ key }) => isScalar(key) && String(key.value) === name)?.key,
    );
}

/**
 * Where a field starts. A key the file leaves out has no place, so the nearest parent that exists
 * stands for it: the file can point at what holds the field, and nothing else.
 */
function offsetOf(document: Document, { path, atKey }: Issue): number {
    const key = atKey === true ? keyStartOf(document, path) : undefined;

    if (key !== undefined) {
        return key;
    }

    for (let depth = path.length; depth > 0; depth -= 1) {
        const start = startOf(document.getIn(path.slice(0, depth), true));

        if (start !== undefined) {
            return start;
        }
    }

    return startOf(document.contents) ?? 0;
}

/**
 * Each problem of a workspace file with the line and column of its field, from 1 as an editor
 * counts them. The text is read again with its positions kept: the reader that checks the file
 * works on values, which know no place.
 */
export function mandorProblems(text: string, issues: readonly Issue[]): MandorProblem[] {
    const lines = new LineCounter();
    const document = parseDocument(text.replace(LEADING_MARK, ''), { lineCounter: lines });

    return issues.map((issue) => {
        const { line, col } = lines.linePos(offsetOf(document, issue));

        return {
            path: issue.path.map(String).join('.'),
            message: issue.message,
            line,
            column: col,
        };
    });
}

/** A problem as a line a person reads: where it is, which field and what is wrong. */
export function problemLine({ line, column, path, message }: MandorProblem): string {
    const place = `line ${String(line)}, column ${String(column)}`;

    return path === '' ? `${place}: ${message}` : `${place}: ${path}: ${message}`;
}

/** What a text that does not read as YAML is told, before the words of the parser. */
const NOT_YAML = 'The file is not valid YAML';

/**
 * Where a text stops reading as YAML, when it does: the first mistake the parser finds, at the line
 * and column it found it, in the parser's own words. None when the text reads. A file written by
 * hand needs that place; the line of its first key would not help find it.
 */
export function syntaxProblems(text: string): MandorProblem[] {
    const lines = new LineCounter();
    const document = parseDocument(text.replace(LEADING_MARK, ''), {
        lineCounter: lines,
        prettyErrors: false,
    });
    const [first] = document.errors;

    if (first === undefined) {
        return [];
    }

    const { line, col } = lines.linePos(first.pos[0]);

    return [{ path: '', message: `${NOT_YAML}: ${first.message}`, line, column: col }];
}
