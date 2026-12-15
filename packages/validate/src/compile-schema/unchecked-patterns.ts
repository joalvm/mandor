import {
    findNodeAtLocation,
    getNodeValue,
    type JSONPath,
    parseTree,
    type Node,
} from 'jsonc-parser';

import { allSpotsOf } from '../schema-strictness/schema-spots.js';
import type { TextRange } from '../text-range/range-of-pointer.js';
import { isRecord } from '../validate-value/schema-issue.js';

import { uncheckedName, uncheckedPattern } from './pattern-risk.js';

/**
 * Where a schema text writes each pattern the checker leaves out, so the editor of the schema
 * can say so over it: a value it judges is let through that pattern, and whoever wrote it sees
 * why. Read as the checker reads the text, comments and a trailing comma included.
 */
export function uncheckedPatternRanges(source: string): TextRange[] {
    const root = parseTree(source, [], { allowTrailingComma: true });

    if (root === undefined) {
        return [];
    }

    return allSpotsOf(getNodeValue(root))
        .flatMap(({ schema, path }) => uncheckedNodesOf(root, schema, path))
        .map((node) => ({ from: node.offset, to: node.offset + node.length }));
}

/** The pattern of one schema and the names of its `patternProperties` that the checker leaves out. */
function uncheckedNodesOf(root: Node, schema: Record<string, unknown>, path: JSONPath): Node[] {
    const pattern = schema['pattern'];
    const named = isRecord(schema['patternProperties']) ? schema['patternProperties'] : {};
    const values =
        typeof pattern === 'string' && uncheckedPattern(pattern)
            ? [findNodeAtLocation(root, [...path, 'pattern'])]
            : [];
    // The node at a key is its value: the name is the first child of the pair that holds it.
    const names = Object.keys(named)
        .filter(uncheckedName)
        .map(
            (name) =>
                findNodeAtLocation(root, [...path, 'patternProperties', name])?.parent
                    ?.children?.[0],
        );

    return [...values, ...names].filter((node): node is Node => node !== undefined);
}
