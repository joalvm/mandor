/** An item an import would file is not one an app opens, so none of it is written. */
export class ImportItemInvalidError extends Error {
    readonly route: string;

    constructor(route: string, problem: string) {
        super(`the item "${route}" is not one an app opens: ${problem}`);
        this.name = 'ImportItemInvalidError';
        this.route = route;
    }
}
