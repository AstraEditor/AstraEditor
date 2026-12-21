import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import postcssSimpleVars from 'postcss-simple-vars';
import autoprefixer from 'autoprefixer';
import { assetQueriesPlugin, generateScopedClassName, umdToEsmPlugin } from './scripts/vite-plugins.mjs';

const require = createRequire(import.meta.url);
const rootDir = path.dirname(fileURLToPath(import.meta.url));
const resolveFromGui = (id) => require.resolve(id, { paths: [rootDir] });
const root = process.env.ROOT || '';
if (root.length > 0 && !root.endsWith('/')) {
  throw new Error('If ROOT is defined, it must have a trailing slash.');
}

export default defineConfig({
  root: rootDir,
  publicDir: false,
  define: {
    global: 'globalThis',
    'process.env.DEBUG': JSON.stringify(process.env.DEBUG === 'true'),
    'process.env.ENABLE_SERVICE_WORKER': JSON.stringify(process.env.ENABLE_SERVICE_WORKER === 'true'),
    'process.env.ROOT': JSON.stringify(root),
    'process.env.ROUTING_STYLE': JSON.stringify(process.env.ROUTING_STYLE || 'filehash'),
    'process.env.ENABLE_WINDCHIMES': JSON.stringify(process.env.ENABLE_WINDCHIMES === 'true')
  },
  resolve: {
    alias: [
      { find: /^text-encoding$/, replacement: path.resolve(rootDir, 'src/lib/tw-text-encoder.js') },
      {
        find: /^scratch-render-fonts$/,
        replacement: path.resolve(rootDir, 'src/lib/tw-scratch-render-fonts/index.js')
      },
      { find: /^path$/, replacement: resolveFromGui('path-browserify') },
      { find: /^process$/, replacement: resolveFromGui('process/browser') },
      { find: /^buffer$/, replacement: resolveFromGui('buffer/') }
    ]
  },
  assetsInclude: ['**/*.hex'],
  css: {
    modules: {
      localsConvention: 'camelCase',
      generateScopedName: generateScopedClassName
    },
    postcss: { plugins: [postcssSimpleVars(), autoprefixer()] }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: ['chrome70', 'safari12', 'firefox68', 'edge18'],
    sourcemap: Boolean(process.env.SOURCEMAP),
    lib: {
      entry: path.resolve(rootDir, 'src/index.js'),
      name: 'GUI',
      formats: ['umd'],
      fileName: () => 'js/scratch-gui.js'
    },
    rolldownOptions: {
      external: ['react', 'react-dom'],
      output: {
        globals: { react: 'React', 'react-dom': 'ReactDOM' },
        inlineDynamicImports: true
      }
    }
  },
  plugins: [assetQueriesPlugin(), umdToEsmPlugin()]
});
