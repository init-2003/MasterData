import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  plugins: [react()],
  test: { setupFiles: ['./tests/setup.js'] },
});
