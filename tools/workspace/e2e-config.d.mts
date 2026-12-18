import type { PlaywrightTestConfig } from '@playwright/test';

export const E2E_CONFIG: PlaywrightTestConfig;
export function e2eConfigOf(
    app: 'async' | 'sync',
    env?: Record<string, string | undefined>,
    testDir?: string | URL,
): PlaywrightTestConfig;
