import type { ScriptSnapshot } from '@mandor/script';
import {
    type ResolutionBudget,
    resolutionBudget,
    resolveText,
    type VariableScope,
} from '@mandor/vars';

import { variableScopeOf, type EnvironmentScope } from '../environment/environment-scope.js';

type SnapshotVariable = ScriptSnapshot['variables'][number];

/** The names a script may ask for: those of every level but the dynamic values, made per send. */
function namesOf(scope: VariableScope): Set<string> {
    return new Set(
        scope
            .filter((level) => level.name !== 'dynamic')
            .flatMap((level) => Object.keys(level.values)),
    );
}

/** What every name of one snapshot reads from: the scope, its secret names and one budget. */
type Snapshotting = { scope: VariableScope; secret: ReadonlySet<string>; budget: ResolutionBudget };

/** The names whose strongest level declares them secret, found in one pass over the levels. */
function secretNamesOf(scope: VariableScope): Set<string> {
    const owned = new Set<string>();
    const secret = new Set<string>();

    for (const level of scope) {
        const declared = new Set(level.secret ?? []);
        const fresh = Object.keys(level.values).filter((name) => !owned.has(name));

        for (const name of fresh) {
            owned.add(name);
        }

        for (const name of fresh.filter((each) => declared.has(each))) {
            secret.add(name);
        }
    }

    return secret;
}

/** A secret is its name alone; any other value resolves, with a secret inside it left as `{{name}}`. */
function variableOf(run: Snapshotting, name: string): SnapshotVariable {
    if (run.secret.has(name)) {
        return { name, withheld: true };
    }

    const { scope, budget } = run;

    return { name, value: resolveText(`{{${name}}}`, scope, { secrets: 'off', budget }).text };
}

/**
 * The variables of a script as it sees them when it starts: every level of the send with what
 * scripts set on top, each name once, as it resolves. No value of a secret is in it. The names
 * share one budget: thousands of variables that each name a big tree would otherwise each spend a
 * whole one, and the send would wait minutes before its first script.
 */
export function variableSnapshot(
    scope: EnvironmentScope,
    script: Readonly<Record<string, string>>,
): SnapshotVariable[] {
    const composed = variableScopeOf(scope, script);

    const run = { scope: composed, secret: secretNamesOf(composed), budget: resolutionBudget() };

    return [...namesOf(composed)].map((name) => variableOf(run, name));
}
