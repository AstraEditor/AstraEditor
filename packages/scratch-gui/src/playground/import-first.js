import { Buffer } from 'buffer';
import process from 'process/browser';
import '../lib/tw-polyfill';
import '../lib/normalize.module.css';

// The old webpack build injected these with ProvidePlugin. Vite does not
// polyfill Node globals, so expose the browser implementations explicitly.
if (typeof globalThis.Buffer === 'undefined') globalThis.Buffer = Buffer;
if (typeof globalThis.process === 'undefined') globalThis.process = process;
