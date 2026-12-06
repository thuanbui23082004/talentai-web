import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Conservative import reachability: an unused barrel export still counts as used.
// This reports candidates for review, never deletes files automatically.
const root = process.cwd();
const normalize = (file) => path.resolve(file).replaceAll('\\', '/');
const relative = (file) => path.relative(root, file).replaceAll('\\', '/');
function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : [normalize(file)];
  });
}
const sourceFiles = walk('src').filter((file) => /\.(?:[cm]?[jt]sx?|css)$/.test(file));
const testFiles = walk('tests').filter((file) => /\.[cm]?[jt]sx?$/.test(file));
const scriptFiles = walk('scripts').filter((file) => /\.[cm]?[jt]sx?$/.test(file));
const configs = fs.readdirSync(root).filter((file) => /\.(?:config\.[cm]?[jt]s|config\.tsx)$/.test(file)).map(normalize);
const { config } = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
const graph = new Map();
const packages = new Set();
function dependency(specifier, containingFile) {
  if (!specifier.startsWith('.') && !specifier.startsWith('@/')) {
    packages.add(specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]);
  }
  const resolved = ts.resolveModuleName(specifier, containingFile, options, ts.sys).resolvedModule?.resolvedFileName;
  if (resolved && !resolved.includes('node_modules')) return normalize(resolved);
  if (specifier.endsWith('.css')) {
    const candidate = specifier.startsWith('@/') ? path.join(root, 'src', specifier.slice(2)) : path.resolve(path.dirname(containingFile), specifier);
    if (fs.existsSync(candidate)) return normalize(candidate);
  }
}
for (const file of [...sourceFiles, ...testFiles, ...scriptFiles, ...configs]) {
  const text = fs.readFileSync(file, 'utf8');
  const dependencies = [];
  if (file.endsWith('.css')) {
    for (const match of text.matchAll(/@import\s+['"]([^'"]+)['"]/g)) {
      const target = dependency(match[1], file);
      if (target) dependencies.push(target);
    }
  } else {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    function visit(node) {
      const specifier = (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) ? node.moduleSpecifier
        : ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require') ? node.arguments[0] : undefined;
      if (specifier && ts.isStringLiteral(specifier)) {
        const target = dependency(specifier.text, file);
        if (target) dependencies.push(target);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  graph.set(file, dependencies);
}
function reachable(entries) {
  const seen = new Set();
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    for (const dependency of graph.get(file) ?? []) visit(dependency);
  }
  entries.forEach(visit);
  return seen;
}
const entries = sourceFiles.filter((file) => relative(file).startsWith('src/app/') || /src\/(proxy|instrumentation(?:-client)?)\.[jt]s$/.test(file));
const runtime = reachable([...entries, ...configs, ...scriptFiles]);
const all = reachable([...entries, ...configs, ...scriptFiles, ...testFiles]);
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
console.log(JSON.stringify({
  sourceFiles: sourceFiles.length,
  unreachable: sourceFiles.filter((file) => !all.has(file)).map(relative),
  testOnly: sourceFiles.filter((file) => all.has(file) && !runtime.has(file)).map(relative),
  packagesWithoutStaticImport: Object.keys(manifest.dependencies).filter((name) => !packages.has(name)),
}, null, 2));
