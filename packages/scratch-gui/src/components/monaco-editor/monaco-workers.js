// Monaco used to get its workers from monaco-editor-webpack-plugin. Vite exposes
// workers through ?worker imports, so register the same worker set explicitly.
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import TypescriptWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

if (typeof self !== 'undefined') {
  self.MonacoEnvironment = {
    getWorker(_moduleId, label) {
      if (label === 'json') return new JsonWorker();
      if (label === 'typescript' || label === 'javascript') return new TypescriptWorker();
      return new EditorWorker();
    }
  };
}
