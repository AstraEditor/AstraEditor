import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const statSafe = (file) => {
  try {
    return fs.statSync(file);
  } catch {
    return null;
  }
};

// Keep the old webpack-style `file_local_hash` names. Addons discover classes by
// matching this pattern, and `.module.css` files must not leak `.module` into it.
const generateScopedClassName = (name, filename) => {
  const base = path
    .basename(filename)
    .replace(/\.module\.css$/i, '')
    .replace(/\.css$/i, '')
    .replace(/[^\w-]/g, '_');
  const hash = crypto.createHash('sha256').update(`${filename}:${name}`).digest('base64url').slice(0, 5);
  return `${base}_${name}_${hash}`;
};

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character]
  );

/**
 * Asset queries that replace webpack inline loaders. This is a small, Vite-native
 * convention and is not a webpack loader emulator:
 *   - ?recolor     -> default export of a function producing a recolored SVG data URL
 *   - ?base64      -> default export of the file's base64 contents
 *   - ?arraybuffer -> default export of the file's ArrayBuffer contents
 */
const assetQueriesPlugin = () => {
  const queryRE = /\?(recolor|base64|arraybuffer)$/;

  return {
    name: 'scratch-asset-queries',
    enforce: 'pre',
    resolveId(source, importer) {
      const match = source.match(queryRE);
      if (!match) return null;
      const clean = source.slice(0, -match[0].length);
      return this.resolve(clean, importer, { skipSelf: true }).then((resolved) => {
        if (!resolved) return null;
        return resolved.id + match[0];
      });
    },
    load(id) {
      const match = id.match(queryRE);
      if (!match) return null;
      const file = id.slice(0, -match[0].length);
      this.addWatchFile(file);
      const buffer = fs.readFileSync(file);

      if (match[1] === 'base64') {
        return { code: `export default ${JSON.stringify(buffer.toString('base64'))};`, map: null };
      }

      if (match[1] === 'arraybuffer') {
        const base64 = buffer.toString('base64');
        return {
          code: [
            `const binary = atob(${JSON.stringify(base64)});`,
            'const bytes = new Uint8Array(binary.length);',
            'for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);',
            'export default bytes.buffer;'
          ].join('\n'),
          map: null
        };
      }

      // Replaces the old tw-recolor webpack loader with a normal Vite query.
      const source = buffer.toString('utf8');
      const code = [
        `const original = ${JSON.stringify(source)};`,
        'const getSRC = () => {',
        "  const recolor = typeof Recolor === 'object' && Recolor; ",
        '  if (!recolor) return "data:image/svg+xml;," + encodeURIComponent(original);',
        '  const recolored = original',
        '    .replace(/#855cd6/gi, recolor.primary)',
        '    .replace(/#a384e0/gi, recolor.primaryLight || recolor.primary);',
        '  return "data:image/svg+xml;," + encodeURIComponent(recolored);',
        '};',
        'export default getSRC;',
        ''
      ].join('\n');
      return { code, map: null };
    }
  };
};

const htmlPagesPlugin = ({ root, appName, meta, rootDir }) => {
  const titles = {
    'index.html': `${appName} - Run Scratch projects faster`,
    'editor.html': `${appName} - Run Scratch projects faster`,
    'fullscreen.html': `${appName} - Run Scratch projects faster`,
    'embed.html': `Embedded Project - ${appName}`,
    'addons.html': `Addon Settings - ${appName}`,
    'credits.html': `${appName} Credits`
  };
  const metaTags = Object.entries(meta)
    .map(([name, value]) => `<meta name="${escapeHtml(name)}" content="${escapeHtml(value)}">`)
    .join('\n    ');

  return {
    name: 'scratch-html-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const file = path.basename(ctx.filename);
        const title = titles[file] || appName;
        const manifestLink =
          root === '/' || root === '' ? `<link rel="manifest" href="${root}manifest.webmanifest">` : '';
        const result = html
          .replaceAll('vite.env.APP_TITLE', title)
          .replaceAll('vite.env.APP_NAME', appName)
          .replaceAll('vite.env.MANIFEST_LINK', manifestLink)
          .replaceAll('vite.env.ROOT_JSON', JSON.stringify(root))
          .replaceAll('vite.env.ROOT', root);
        if (!result.includes('vite.env.')) {
          return metaTags ? result.replace('</head>', `  ${metaTags}\n</head>`) : result;
        }
        return result;
      }
    }
  };
};

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const copyStaticPlugin = ({ rootDir, scratchBlocksDir }) => {
  const defaultBlocksMedia = path.join(scratchBlocksDir, 'media');
  const highContrastOverride = path.join(rootDir, 'src/lib/themes/blocks/high-contrast-media/blocks-media');
  const examplesExtensions = path.join(rootDir, 'src/examples/extensions');
  let outDir = '';

  const copies = [
    { from: defaultBlocksMedia, to: 'static/blocks-media/default' },
    { from: defaultBlocksMedia, to: 'static/blocks-media/high-contrast' },
    { from: highContrastOverride, to: 'static/blocks-media/high-contrast' },
    { from: examplesExtensions, to: 'static/extensions' }
  ];

  const devDirs = [
    { prefix: '/static/blocks-media/default/', dirs: [defaultBlocksMedia] },
    { prefix: '/static/blocks-media/high-contrast/', dirs: [highContrastOverride, defaultBlocksMedia] },
    { prefix: '/static/extensions/', dirs: [examplesExtensions] }
  ];

  const findDevFile = (pathname) => {
    for (const { prefix, dirs } of devDirs) {
      if (!pathname.startsWith(prefix)) continue;
      const relative = decodeURIComponent(pathname.slice(prefix.length));
      for (const dir of dirs) {
        const resolved = path.resolve(dir, relative);
        if (resolved !== dir && !resolved.startsWith(dir + path.sep)) continue;
        const stat = statSafe(resolved);
        if (stat && stat.isFile()) return resolved;
      }
    }
    return null;
  };

  return {
    name: 'scratch-copy-static-assets',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || !req.url.startsWith('/static/')) return next();
        const file = findDevFile(new URL(req.url, 'http://localhost').pathname);
        if (!file) return next();
        res.setHeader('Content-Type', mimeTypes[path.extname(file).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(file).on('error', next).pipe(res);
      });
    },
    closeBundle() {
      for (const { from, to } of copies) {
        if (!statSafe(from)) continue;
        fs.cpSync(from, path.resolve(outDir, to), { recursive: true, force: true });
      }
    }
  };
};

const legacyRoutesPlugin = () => ({
  name: 'scratch-legacy-routes',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (!req.url) return next();
      const [pathname, query = ''] = req.url.split('?');
      const rewrites = [
        [/^\/\d+\/?$/, '/index.html'],
        [/^\/\d+\/fullscreen\/?$/, '/fullscreen.html'],
        [/^\/\d+\/editor\/?$/, '/editor.html'],
        [/^\/\d+\/embed\/?$/, '/embed.html'],
        [/^\/addons\/?$/, '/addons.html']
      ];
      const match = rewrites.find(([regex]) => regex.test(pathname));
      if (match) req.url = match[1] + (query ? `?${query}` : '');
      next();
    });
  }
});

// Small compatibility transform for UMD files that Vite must consume as ESM.
// Only used for scratch-l10n's locale files and the bundled Chart.js build.
const umdToEsmPlugin = () => ({
  name: 'umd-to-esm',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('.js')) return null;
    if (!id.includes('/scratch-l10n/src/') && !id.endsWith('/addons/libraries/thirdparty/cs/chart.min.js')) {
      return null;
    }
    if (!code.includes('typeof define') || !code.includes('define.amd')) return null;
    if (/^\s*export\s/m.test(code)) return null;
    return {
      code: [
        'const module = { exports: {} };',
        'const exports = module.exports;',
        '(function () {',
        code,
        '}).call(module.exports);',
        'export default module.exports;',
        ''
      ].join('\n'),
      map: null
    };
  }
});

export {
  assetQueriesPlugin,
  copyStaticPlugin,
  generateScopedClassName,
  htmlPagesPlugin,
  legacyRoutesPlugin,
  statSafe,
  umdToEsmPlugin
};
