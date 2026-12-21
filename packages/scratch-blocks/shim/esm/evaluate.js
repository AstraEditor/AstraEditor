// Evaluates one of the Closure-compiled Blockly scripts with the same shared
// lexical scope that the old webpack imports-loader/exports-loader shims built.
// The scripts rely on top-level `this` being the browser global.
export const evaluateBlocklySource = (source, Blockly, goog) => {
  const run = new Function('Blockly', 'goog', `${source}\n;return Blockly;`);
  return run.call(globalThis, Blockly, goog);
};
