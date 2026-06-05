// server/vitest.config.js

import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        // Automatically makes 'describe', 'it', 'expect', 'beforeEach', etc. available globally
        globals: true,
        // Looks for any files ending in .test.js or .spec.js inside src/
        include: ['src/**/*.test.js'],
    },
});