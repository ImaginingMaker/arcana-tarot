import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html'],
        reportsDirectory: './coverage',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/main.tsx',
          'src/vite-env.d.ts',
          'src/test/**',
          'src/types/**',
          'src/**/*.test.{ts,tsx}',
          'src/three/TarotCanvas.tsx',
          'src/three/scenes/**',
          'src/three/cards/**',
          'src/three/environment/**',
          'src/three/CameraRig.tsx',
          'src/three/PostFX.tsx',
          'src/three/ReadingMotionContext.tsx',
        ],
      },
    },
  }),
);
