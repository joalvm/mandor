import type { Node } from 'jsonc-parser';

import { keysOf, memberOf, stringsOf } from './schema-document.js';
import type { KeywordFact } from './schema-keywords.js';
import { filterOf, nextAfter, type Replaced, type SchemaSuggestion } from './schema-suggestion.js';
import { VOCABULARY_URIS } from './schema-values.js';

/** A key being written inside the map one keyword holds, and the schema that writes it. */
export type MemberSpot = {
    keyword: KeywordFact;
    replaced: Replaced;
    schema: Node | undefined;
    text: string;
    typing: string;
};

/** The keys a map of a keyword can take, and what each one holds once written. */
type MemberKeys = { keys: readonly string[]; value: string };

type KeysOf = (spot: MemberSpot) => MemberKeys;

/** The properties the schema declares, for a map that speaks of each one of them. */
function declared(value: string): KeysOf {
    return (spot) => ({ keys: keysOf(memberOf(spot.schema, 'properties')), value });
}

/** A property `required` names before `properties` declares it: the next one to declare. */
function requiredUndeclared(spot: MemberSpot): MemberKeys {
    return { keys: stringsOf(memberOf(spot.schema, 'required')), value: '{$1}' };
}

const KEYS_OF: Partial<Record<string, KeysOf>> = {
    $vocabulary: () => ({ keys: VOCABULARY_URIS, value: '${1|true,false|}' }),
    dependencies: declared('["$1"]'),
    dependentRequired: declared('["$1"]'),
    dependentSchemas: declared('{$1}'),
    properties: requiredUndeclared,
};

/**
 * The keys the standard and the document suggest inside a map: the properties a dependency can
 * speak of, a property `required` already asks for, a vocabulary of the standard. Any other name
 * is the writer's own, and nothing is suggested for it.
 */
export function memberSuggestions(spot: MemberSpot): SchemaSuggestion[] {
    const keysOfMap = KEYS_OF[spot.keyword.name];

    if (keysOfMap === undefined) {
        return [];
    }

    const map = memberOf(spot.schema, spot.keyword.name);
    const written = new Set(keysOf(map).filter((key) => key !== spot.typing));
    const { keys, value } = keysOfMap(spot);
    const next = nextAfter(spot.text, spot.replaced.to);

    return keys
        .filter((key) => !written.has(key))
        .map((key, index) => ({
            filter: filterOf(key, spot.replaced),
            from: spot.replaced.from,
            insert: next === ':' ? `"${key}"` : `"${key}": ${value}${next === '"' ? ',' : ''}`,
            kind: 'property',
            label: key,
            retrigger: false,
            sort: String(index).padStart(3, '0'),
            to: spot.replaced.to,
        }));
}
