import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { MAIN_USAGE, MCP_USAGE } from '../../../src/cli/usage.js';
import { startMcpSession } from '../support/mcp-session.js';

/** The skill as `npx skills add joalvm/mandor` finds it, through `skills.sh.json`. */
const SKILL_DIR = fileURLToPath(new URL('../../../skill/mandor', import.meta.url));

/** The skill as an agent reads it, and the frontmatter that tells the agent when to read it. */
async function skill(): Promise<{ name: string; description: string; text: string }> {
    const text = await readFile(join(SKILL_DIR, 'SKILL.md'), 'utf8');
    const front = /^---\nname: (?<name>.+)\ndescription: (?<description>.+)\n---\n/u.exec(text);

    return {
        name: front?.groups?.['name'] ?? '',
        description: front?.groups?.['description'] ?? '',
        text,
    };
}

describe('the skill an agent learns mandor from', () => {
    /** Agents find a skill by these two fields; past 1024 characters a description is cut. */
    it('is named mandor, and says when to use it in one description', async () => {
        const { name, description } = await skill();

        expect(name).toBe('mandor');
        expect(description.length).toBeGreaterThan(100);
        expect(description.length).toBeLessThanOrEqual(1024);
    });

    /** A tool the skill never names is one an agent does not know it has. */
    it('names every tool the server offers when everything is allowed', async () => {
        const { text } = await skill();
        const session = await startMcpSession(join(tmpdir(), 'mandor-skill-no-app-data'), {
            allow: { execute: true, secretsEnv: true, scripts: true },
        });
        const { tools } = await session.client.listTools();

        await session.close();

        expect(tools.map(({ name }) => name).filter((name) => !text.includes(name))).toEqual([]);
    });

    it('teaches the commands of the CLI, and each flag of the server', async () => {
        const { text } = await skill();
        const taught = [
            ...['mandor ls', 'mandor run', 'mandor import', 'mandor validate'],
            ...['mandor schema', '--allow-execute'],
        ];

        expect(
            [...taught, '--allow-secrets-env', '--allow-scripts'].filter(
                (each) => !text.includes(each),
            ),
        ).toEqual([]);
    });

    /** A pass that nothing checked is not one an agent may report as checked: the skill says so. */
    it('teaches what passing means, and what to ask when that is not enough', async () => {
        const { text } = await skill();

        expect(
            [
                'What passing means',
                '--strict',
                'strict: true',
                'verified',
                'unverified',
                'reportVersion',
            ].filter((each) => !text.includes(each)),
        ).toEqual([]);
    });

    /** The CLI writes no skill anywhere: its help tells how a person installs it, if they want. */
    it.each([
        ['mandor --help', MAIN_USAGE],
        ['mandor mcp --help', MCP_USAGE],
    ])('is offered at the end of %s', (_command, usage) => {
        expect(usage.trimEnd().endsWith('npx skills add joalvm/mandor')).toBe(true);
    });
});
