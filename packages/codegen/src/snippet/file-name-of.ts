/** The name a file goes by in a form: the last segment of its path, on any system. */
export function fileNameOf(path: string): string {
    return path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1);
}
