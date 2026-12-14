import type { InteropFile } from './interop-format.js';

const BYTE_ORDER_MARK = '\uFEFF';

/**
 * The file as it says its thing, without the mark some editors and systems write in front of a
 * UTF-8 text: it is not part of the document, and a reader that meets it is not reading a
 * different file. A file with no mark is returned as it is.
 */
export function withoutByteOrderMark(file: InteropFile): InteropFile {
    return file.text.startsWith(BYTE_ORDER_MARK) ? { ...file, text: file.text.slice(1) } : file;
}
