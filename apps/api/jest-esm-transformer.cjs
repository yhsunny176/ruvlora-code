const ts = require('typescript');

module.exports = {
  process(sourceText, sourcePath) {
    const patched = sourceText.replace(
      /\bimport\.meta\.url\b/g,
      "require('url').pathToFileURL(__filename).href",
    );
    const result = ts.transpileModule(patched, {
      fileName: sourcePath,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2015,
        allowJs: true,
        esModuleInterop: true,
      },
    });
    return { code: result.outputText };
  },
};
