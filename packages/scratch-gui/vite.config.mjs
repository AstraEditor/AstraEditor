import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import { APP_NAME } from './src/lib/brand.mjs';

import postcssSimpleVars from 'postcss-simple-vars';
import autoprefixer from 'autoprefixer';
import {
  assetQueriesPlugin,
  copyStaticPlugin,
  htmlPagesPlugin,
  legacyRoutesPlugin,
  umdToEsmPlugin,
  generateScopedClassName
} from './scripts/vite-plugins.mjs';

const require = createRequire(import.meta.url);
const rootDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceDir = path.resolve(rootDir, '../..');

const root = process.env.ROOT || '';
if (root.length > 0 && !root.endsWith('/')) {
  throw new Error('If ROOT is defined, it must have a trailing slash.');
}

const meta = JSON.parse(process.env.EXTRA_META || '{}');

const resolveFromGui = (id) => require.resolve(id, { paths: [rootDir] });

const reactIntlCompatPath = path.resolve(rootDir, 'src/lib/react-intl-compat.jsx');

// react-intl 12 移除了 injectIntl / intlShape，代码里还有大量旧用法，统一转到本地兼容层
const reactIntlCompatPlugin = {
  name: 'react-intl-compat',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source !== 'react-intl') return null;
    if (importer && path.resolve(importer) === reactIntlCompatPath) return null;
    return reactIntlCompatPath;
  }
};

export default defineConfig(({ command }) => ({
  root: rootDir,
  // Relative paths preserve the old webpack `publicPath: root || ''` behavior
  // when the app is deployed under a sub-path without setting ROOT.
  base: root || (command === 'build' ? './' : '/'),
  publicDir: path.resolve(rootDir, 'static'),

  define: {
    global: 'globalThis',
    'process.env.DEBUG': JSON.stringify(process.env.DEBUG === 'true'),
    'process.env.ENABLE_SERVICE_WORKER': JSON.stringify(process.env.ENABLE_SERVICE_WORKER === 'true'),
    'process.env.ROOT': JSON.stringify(root),
    'process.env.ROUTING_STYLE': JSON.stringify(process.env.ROUTING_STYLE || 'filehash'),
    'process.env.ENABLE_WINDCHIMES': JSON.stringify(process.env.ENABLE_WINDCHIMES === 'true'),
    'process.cwd': '() => "/"'
  },

  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: [
      { find: /^text-encoding$/, replacement: path.resolve(rootDir, 'src/lib/tw-text-encoder.js') },
      {
        find: /^scratch-render-fonts$/,
        replacement: path.resolve(rootDir, 'src/lib/tw-scratch-render-fonts/index.js')
      },
      // Ensure there is exactly one React instance in the bundle.
      { find: /^react$/, replacement: path.resolve(rootDir, 'node_modules/react') },
      { find: /^react-dom$/, replacement: path.resolve(rootDir, 'node_modules/react-dom') },
      { find: /^path$/, replacement: resolveFromGui('path-browserify') },
      { find: /^process$/, replacement: resolveFromGui('process/browser') },
      { find: /^buffer$/, replacement: resolveFromGui('buffer/') },
      { find: /^url$/, replacement: resolveFromGui('url/') }
    ]
  },
  assetsInclude: ['**/*.hex'],

  optimizeDeps: {
    // Workspace packages are still CommonJS and are linked by pnpm. Pre-bundle
    // them explicitly so dev mode gets the same CJS interop as the build.
    // Edits inside linked workspace sources do not invalidate Vite's dep cache by themselves.
    include: [
      'scratch-vm',
      'scratch-render',
      'scratch-audio',
      '@turbowarp/scratch-svg-renderer',
      '@turbowarp/scratch-storage',
      'scratch-parser',
      // GUI imports these implementation modules directly. In dev they would
      // otherwise bypass the optimized scratch-vm bundle as raw CommonJS.
      'scratch-vm/src/extension-support/argument-type',
      'scratch-vm/src/extension-support/block-type',
      'scratch-vm/src/dispatch/central-dispatch'
    ]
  },

  css: {
    modules: {
      localsConvention: 'camelCase',
      generateScopedName: generateScopedClassName
    },
    postcss: {
      plugins: [postcssSimpleVars(), autoprefixer()]
    }
  },

  server: {
    host: '0.0.0.0',
    port: Number(process.env.PORT) || 8601,
    strictPort: false,
    headers: { 'Document-Isolation-Policy': 'isolate-and-credentialless' }, // SharedArrayBuffer
    fs: { allow: [workspaceDir] }
  },

  worker: {
    format: 'iife'
  },

  build: {
    outDir: 'build',
    emptyOutDir: true,
    target: ['chrome70', 'safari12', 'firefox68', 'edge18'],
    sourcemap: Boolean(process.env.SOURCEMAP),
    rolldownOptions: {
      input: {
        index: path.resolve(rootDir, 'index.html'),
        editor: path.resolve(rootDir, 'editor.html'),
        fullscreen: path.resolve(rootDir, 'fullscreen.html'),
        embed: path.resolve(rootDir, 'embed.html'),
        addons: path.resolve(rootDir, 'addons.html'),
        credits: path.resolve(rootDir, 'credits.html')
      },
      output: {
        entryFileNames: 'js/[name].[hash].js',
        // Jekyll 会忽略下划线开头的文件，addon 的 _runtime_entry 分块需要去掉前导下划线
        chunkFileNames: (chunkInfo) => `js/${chunkInfo.name.replace(/^_+/, '')}.[hash].js`,
        assetFileNames: 'static/assets/[name].[hash][extname]'
      }
    }
  },

  plugins: [
    reactIntlCompatPlugin,
    htmlPagesPlugin({ root, appName: APP_NAME, meta, rootDir }),
    assetQueriesPlugin(),
    umdToEsmPlugin(),
    copyStaticPlugin({ rootDir, scratchBlocksDir: path.resolve(rootDir, '../scratch-blocks') }),
    legacyRoutesPlugin()
  ]
}));
