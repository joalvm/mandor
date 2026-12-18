import { defineConfig } from '@playwright/test';

import { e2eConfigOf } from '../../tools/workspace/e2e-config.mjs';

export default defineConfig(e2eConfigOf('async'));
