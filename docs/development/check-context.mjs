// Run from the application checkout. Only --write-imports writes a file.
import { URL, fileURLToPath } from 'node:url';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { format } from 'prettier';
import ts from 'typescript';
import { parse } from 'vue/compiler-sfc';

process.chdir(fileURLToPath(new URL('../../', import.meta.url)));

const codeBase = 'https://github.com/Dmitryaf/trajectory-life/';
const codePrefixes = ['tree/main/', 'blob/main/'].map((kind) => codeBase + kind);
const mapFile = 'docs/PROJECT_MAP.md';
const graphFile = 'docs/development/FEATURE_IMPORTS.md';
function read(file) {
  const text = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  if (!file.startsWith('docs/')) return text;
  // Resolve code references against the current app branch, without contacting GitHub.
  return text.replace(/\]\(([^)\s]+)\)/g, (link, url) => {
    const prefix = codePrefixes.find((start) => url.startsWith(start));
    if (!prefix) return link;
    const dest = url.slice(prefix.length);
    return '](' + path.relative(path.dirname(file), dest) + (url.endsWith('/') ? '/' : '') + ')';
  });
}
const list = (dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => dir + '/' + name);
const features = readdirSync('src/features', { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const modules = list('docs/modules'),
  flows = list('docs/flows');
const errors = [];
function compare(label, expected, actual) {
  const wanted = new Set(expected),
    seen = new Set();
  for (const x of actual) {
    if (seen.has(x)) errors.push(label + ' — повтор ' + x);
    if (!wanted.has(x)) errors.push(label + ' — лишнее ' + x);
    seen.add(x);
  }
  for (const x of wanted) if (!seen.has(x)) errors.push(label + ' — отсутствует ' + x);
}
function visit(node, check) {
  check(node);
  ts.forEachChild(node, (child) => visit(child, check));
}
function source(file) {
  let code = read(file);
  if (file.endsWith('.vue')) {
    const { descriptor, errors } = parse(code, { filename: file });
    if (errors.length) throw errors[0];
    code = [descriptor.script, descriptor.scriptSetup].map((s) => s?.content ?? '').join('\n');
  }
  return ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}
function routeEntries() {
  const routes = [];
  const main = source('src/main.ts');
  const views = new Map();
  for (const statement of main.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.name || statement.importClause.isTypeOnly) continue;
    const view = statement.moduleSpecifier.text.match(/^\.\/views\/(.+\.vue)$/)?.[1];
    if (view) views.set(statement.importClause.name.text, view);
  }
  visit(main, (node) => {
    if (!ts.isPropertyAssignment(node) || node.name.getText() !== 'routes') return;
    if (!ts.isArrayLiteralExpression(node.initializer)) throw Error('Проверьте новый формат routes в src/main.ts');
    for (const entry of node.initializer.elements) {
      const prop = (name) => entry.properties?.find((p) => p.name?.getText() === name)?.initializer;
      const url = prop('path')?.text;
      const component = prop('component');
      const view =
        component && ts.isIdentifier(component)
          ? views.get(component.text)
          : component?.getText().match(/import\(['"]\.\/views\/([^'"]+\.vue)['"]\)/)?.[1];
      if (!url || !view) throw Error('Не удалось разобрать маршрут ' + entry.getText());
      routes.push(url + ' → ' + view);
    }
  });
  if (!routes.length) throw Error('Маршруты в src/main.ts не найдены');
  return routes;
}
function imports() {
  const graph = new Map(features.map((name) => [name, new Set()]));
  for (const file of readdirSync('src/features', { recursive: true }).map((f) => f.replaceAll('\\', '/'))) {
    if (!/\.(vue|ts)$/.test(file) || /(__tests__\/|\.(test|spec|stories|d)\.ts$)/.test(file)) continue;
    const from = file.split('/')[0];
    visit(source('src/features/' + file), (node) => {
      let dep;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) dep = node.moduleSpecifier?.text;
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) dep = node.arguments[0]?.text;
      if (!dep || (!dep.startsWith('@/') && !dep.startsWith('.'))) return;
      const name = dep.startsWith('@/') ? 'src/' + dep.slice(2) : path.join('src/features', path.dirname(file), dep);
      const to = name.match(/^src\/features\/([^/]+)/)?.[1];
      if (to && graph.has(to) && to !== from) graph.get(from).add(to);
    });
  }
  return graph;
}
const graph = imports();
const table = [
  '# Прямые импорты между областями',
  '',
  'Строка показывает исходящие ссылки из TypeScript и скриптов Vue, включая импорты типов, реэкспорт и буквальный import(). Тесты, истории, общие слои, вызовы из View и косвенные связи через store сюда не входят. Прочерк означает отсутствие прямого импорта из других каталогов features.',
  '',
  'Для оценки последствий ищите имя в правом столбце. Пользовательские связи описаны в [карте](../PROJECT_MAP.md). Таблица обновляется командой из [инструкции](../README.md).',
  '',
  '| Область | Напрямую импортирует |',
  '| --- | --- |',
  ...features.map((f) => '| [' + f + '](../../src/features/' + f + '/) | ' + ([...graph.get(f)].sort().join(', ') || '—') + ' |'),
  '',
].join('\n');
if (process.argv.includes('--write-imports'))
  writeFileSync(graphFile, await format(table.replaceAll('](../../src/', '](' + codeBase + 'tree/main/src/'), { parser: 'markdown' }));
const rows = (text) =>
  text
    .split('\n')
    .filter((l) => l.startsWith('| ['))
    .map((l) => l.replace(/\s+/g, ' '));
if (!existsSync(graphFile)) errors.push('Нет ' + graphFile);
else compare(graphFile, rows(table), rows(read(graphFile)));

const map = read(mapFile);
const entries = routeEntries();
compare(
  'Маршрут',
  entries,
  [...map.matchAll(/^\|\s*`(\/[^`]*)`\s*\|\s*\[[^\]]+\]\(modules\/[^)]+\.md\)\s*\|\s*\[[^\]]+\]\(\.\.\/src\/views\/([^)]+)\)/gm)].map(
    (m) => m[1] + ' → ' + m[2],
  ),
);
const areas = [...map.matchAll(/^\|\s*\[([^\]]+)\]\(\.\.\/src\/features\/([^/]+)\/\)\s*\|\s*\[[^\]]+\]\((modules\/[^)]+\.md)\)/gm)];
compare(
  'Область',
  features,
  areas.map((m) => m[2]),
);
for (const [, label, folder, page] of areas) {
  if (label !== folder) errors.push('Неверная подпись каталога ' + folder);
  if (existsSync('docs/' + page) && !read('docs/' + page).includes('/src/features/' + folder + '/'))
    errors.push(page + ' — нет точки входа в ' + folder);
}
for (const file of [...modules, ...flows]) {
  if (!map.includes('(' + file.slice(5) + ')')) errors.push('Нет перехода из карты к ' + file);
  const text = read(file);
  if (!/\]\(\.\.\/\.\.\/(tests\/|e2e\/|src\/.*__tests__\/)/.test(text)) errors.push(file + ' — нет ссылки на проверку');
  if (modules.includes(file))
    for (const heading of ['Где искать', 'Данные и связи', 'Что можно сломать', 'Проверка']) {
      if (!text.includes('## ' + heading + '\n')) errors.push(file + ' — нет раздела ' + heading);
    }
}
for (const file of [
  'AGENTS.md',
  'README.md',
  ...readdirSync('openspec', { recursive: true })
    .filter((name) => name.endsWith('.md'))
    .map((name) => 'openspec/' + name.replaceAll('\\', '/')),
  'docs/README.md',

  mapFile,
  ...list('docs/development'),
  ...modules,
  ...flows,
]) {
  const text = readFileSync(file, 'utf8').replace(/```[^]*?```/g, '');
  for (const [, href] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const prefix = codePrefixes.find((start) => href.startsWith(start));
    if (!prefix && /^(https?:|#|mailto:)/.test(href)) continue;
    const target = decodeURIComponent(href.split('#')[0]);
    const to = prefix ? target.slice(prefix.length) : path.join(path.dirname(file), target);
    if (!existsSync(to)) errors.push(file + ' → ' + to);
  }
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    'Карта проверена. Маршрутов ' +
      entries.length +
      ', областей ' +
      features.length +
      ', статей ' +
      modules.length +
      ', сценариев ' +
      flows.length +
      '.',
  );
