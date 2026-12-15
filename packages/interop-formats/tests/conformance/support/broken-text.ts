import type { InteropFile } from '@mandor/interop-core';

import { seededRandom, type SeededRandom } from './seeded-random.js';

/** A text somebody damaged, and how: the name tells a failure where to look. */
type BrokenText = { name: string; text: string };

/** The bytes a damaged file may hold where a good one had something else. */
const STRAY_BYTES = [0x00, 0x22, 0x27, 0x3a, 0x5b, 0x5d, 0x7b, 0x7d, 0xff] as const;

function bytesOf(text: string): Buffer {
    return Buffer.from(text, 'utf8');
}

/** The text cut at a byte: where a copy that died halfway stopped. */
function cut(text: string, random: SeededRandom): BrokenText {
    const bytes = bytesOf(text);
    const at = random.below(bytes.length);

    return { name: `cut at byte ${String(at)}`, text: bytes.subarray(0, at).toString('utf8') };
}

/** The text with one byte changed for another. */
function flipped(text: string, random: SeededRandom): BrokenText {
    const bytes = bytesOf(text);
    const at = random.below(bytes.length);
    const stray = STRAY_BYTES[random.below(STRAY_BYTES.length)] ?? 0;

    bytes[at] = stray;

    return { name: `byte ${String(at)} changed to ${String(stray)}`, text: bytes.toString('utf8') };
}

/** The text without one of its lines. */
function withoutLine(text: string, random: SeededRandom): BrokenText {
    const lines = text.split('\n');
    const at = random.below(lines.length);

    return { name: `line ${String(at)} deleted`, text: lines.toSpliced(at, 1).join('\n') };
}

/** The text with one of its lines said twice. */
function withLineTwice(text: string, random: SeededRandom): BrokenText {
    const lines = text.split('\n');
    const at = random.below(lines.length);

    return {
        name: `line ${String(at)} repeated`,
        text: lines.toSpliced(at, 0, lines[at] ?? '').join('\n'),
    };
}

/** What a seeded variant is made by: each way of damaging a text takes the generator it draws from. */
const DAMAGES: readonly ((text: string, random: SeededRandom) => BrokenText)[] = [
    cut,
    flipped,
    withoutLine,
    withLineTwice,
];

/** What has no damage to draw from: a file with nothing in it, and one with only blanks. */
const BLANKS: readonly BrokenText[] = [
    { name: 'empty', text: '' },
    { name: 'only spaces', text: '   \n\t  \n' },
];

/**
 * The damage of a text, by the number of the variant: the two blank files first, then each way a
 * file gets damaged in turn, so that none is left out however few variants are asked for.
 */
function brokenText(text: string, index: number, random: SeededRandom): BrokenText {
    const blank = BLANKS[index];

    if (blank !== undefined) {
        return blank;
    }

    const damage = DAMAGES[(index - BLANKS.length) % DAMAGES.length] ?? cut;

    return damage(text, random);
}

/** The files of an input with one of them damaged, and what was done to which. */
type BrokenFiles = { name: string; files: InteropFile[] };

/**
 * `count` variants of the files of an input, the same ones for the same seed. Each damages one
 * file, drawn by the seed, and leaves the rest as they were.
 */
export function brokenFilesOf(
    files: readonly InteropFile[],
    count: number,
    seed: number,
): BrokenFiles[] {
    const random = seededRandom(seed);

    return Array.from({ length: count }, (_, index) => {
        const at = random.below(files.length);
        const file = files[at] ?? { path: '', text: '' };
        const broken = brokenText(file.text, index, random);

        return {
            name: `${file.path}: ${broken.name}`,
            files: files.map((each, place) =>
                place === at ? { ...each, text: broken.text } : each,
            ),
        };
    });
}
