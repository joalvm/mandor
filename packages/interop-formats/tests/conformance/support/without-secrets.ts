import type { WorkspaceData } from '@mandor/interop-core';
import type { Variable } from '@mandor/schema';

function blanked(variables: readonly Variable[]): Variable[] {
    return variables.map((variable) => (variable.secret ? { ...variable, value: '' } : variable));
}

/**
 * The workspace with the value of each secret variable blank. A value somebody marked secret
 * never leaves the machine, so a format that does not carry it loses nothing it should keep.
 */
export function withoutSecretValues(data: WorkspaceData): WorkspaceData {
    return {
        ...data,
        environments: data.environments.map((environment) => ({
            ...environment,
            variables: blanked(environment.variables),
        })),
        globals: blanked(data.globals),
    };
}
