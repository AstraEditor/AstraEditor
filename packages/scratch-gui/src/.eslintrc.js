const path = require('path');

module.exports = {
  parser: '@babel/eslint-parser',
  parserOptions: {
    requireConfigFile: false,
    ecmaVersion: 2020,
    sourceType: 'module',
    ecmaFeatures: { jsx: true },
    babelOptions: {
      parserOpts: {
        plugins: ['jsx']
      }
    }
  },
  extends: ['scratch', 'scratch/es6', 'scratch/react', 'plugin:import/errors', 'plugin:prettier/recommended'],
  env: {
    browser: true,
    es2020: true
  },
  globals: {
    process: true,
    EditorPreload: true,
    TurboWarp_Exts: true,
    HotReloadDebug: true,
    openAstraEditorSettings: true
  },
  rules: {
    'valid-jsdoc': 'off',
    'global-require': 'off',
    'no-unused-vars': ['warn', { args: 'after-used', varsIgnorePattern: '^_' }],
    'no-undefined': 'off',
    'no-useless-concat': 'off',
    'prefer-promise-reject-errors': 'off',
    'no-use-before-define': 'off',
    'no-shadow': 'off',
    'import/namespace': 'off',
    'react/prop-types': 'off',
    'react/forbid-prop-types': 'off',
    'react/no-unused-prop-types': 'off',
    'react/no-multi-comp': 'off',
    'react/sort-comp': 'off',
    'react/jsx-no-bind': 'off',
    'react/no-unknown-property': 'off',
    'no-warning-comments': 'off',
    'react/jsx-no-literals': 'off',
    eqeqeq: 'off',
    'no-alert': 'off',
    'no-negated-condition': 'off',
    'react/jsx-handler-names': 'off',
    camelcase: 'off',
    'func-style': 'off',
    'react/no-danger': 'off',
    'no-eq-null': 'off',
    'no-template-curly-in-string': 'off',
    radix: 'off',
    'no-fallthrough': 'off',
    'no-constant-condition': 'off',
    'react/no-did-mount-set-state': 'off',
    'require-await': 'off',
    'react/no-unescaped-entities': 'off',
    'no-dupe-keys': 'off',
    'no-duplicate-imports': 'off',
    'array-callback-return': 'off',
    'no-unused-expressions': 'off',
    'no-confusing-arrow': ['error', { allowParens: true }],
    'require-jsdoc': 'off',
    'import/no-commonjs': 'off',
    'import/no-mutable-exports': 'off',
    'import/no-unresolved': ['error', { ignore: ['\\?(url|raw|inline|worker|recolor)$'] }]
  },
  overrides: [
    {
      files: ['**/.eslintrc.js'],
      env: { node: true },
      rules: { 'import/no-commonjs': 'off' }
    }
  ],
  settings: {
    react: { version: '16.2' },
    'import/resolver': {
      vite: {
        viteConfig: {
          root: path.resolve(__dirname, '..'),
          resolve: {
            alias: {
              '@turbowarp/scratch-l10n/locales/editor-msgs': path.resolve(
                __dirname,
                '../../scratch-l10n/locales/editor-msgs.js'
              ),
              'monaco-editor': path.resolve(__dirname, '../node_modules/monaco-editor/'),
              '@turbowarp/scratch-l10n': path.resolve(__dirname, '../../scratch-l10n/src/index.js'),
              'scratch-audio': path.resolve(__dirname, '../../scratch-audio/src/index.js'),
              'scratch-vm': path.resolve(__dirname, '../../scratch-vm/src/index.js'),
              'scratch-render': path.resolve(__dirname, '../../scratch-render/src/index.js'),
              'scratch-blocks': path.resolve(__dirname, '../../scratch-blocks/shim/esm/vertical.js'),
              'scratch-paint': path.resolve(__dirname, '../../scratch-paint/src/index.js'),
              'monaco-editor': path.resolve(__dirname, '../node_modules/monaco-editor/esm/vs/editor/editor.main.js'),
              'text-encoding': path.resolve(__dirname, 'lib/tw-text-encoder.js'),
              'scratch-render-fonts': path.resolve(__dirname, 'lib/tw-scratch-render-fonts/index.js'),
              react: path.resolve(__dirname, '../node_modules/react'),
              'react-dom': path.resolve(__dirname, '../node_modules/react-dom'),
              path: path.resolve(__dirname, '../node_modules/path-browserify'),
              process: path.resolve(__dirname, '../node_modules/process/browser'),
              buffer: path.resolve(__dirname, '../node_modules/buffer/')
            }
          }
        }
      }
    }
  }
};
