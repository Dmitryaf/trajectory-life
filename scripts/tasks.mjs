// Distributed by documentation-standards. No dependencies or network required.
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs";
import { join, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const cli = process.argv[1] !== undefined;
const request = cli ? null : JSON.parse(fs.readFileSync(0, "utf8"));
const root = cli
  ? dirname(dirname(fileURLToPath(import.meta.url)))
  : request.root;
const base = "openspec/changes/";
const target = base + "project-work/tasks.md";
const check = (ok, message) => {
  if (!ok) throw new Error(message);
};
const git = (...args) =>
  execFileSync("git", ["--no-optional-locks", "-C", root, ...args], {
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
function pathOf(relative) {
  const path = resolve(root, relative);
  check(path.startsWith(root + sep), "Проверьте корень проекта.");
  const info = fs.lstatSync(path);
  check(
    info.isFile() &&
      info.nlink === 1 &&
      path === fs.realpathSync.native(path) &&
      info.size < (relative.startsWith(".agents/skills/") ? 2097152 : 262144),
    "Нужен обычный файл проекта без ссылок.",
  );
  return path;
}
const read = (relative) =>
  new TextDecoder("utf-8", { fatal: true }).decode(
    fs.readFileSync(pathOf(relative)),
  );
const hash = (text) => createHash("sha256").update(text).digest("hex");
function pages() {
  const files = git(
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
    "--",
    ":(glob)openspec/changes/*/tasks.md",
  ).split("\0");
  return [
    ...new Set(
      files.filter((f) =>
        /^openspec\/changes\/(?!archive\/)[a-z0-9][a-z0-9_-]*\/tasks\.md$/.test(
          f,
        ),
      ),
    ),
  ];
}

function rows(text) {
  const lines = text.split(/\r?\n/),
    items = [];
  let fence = "";
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim();
    if (fence) {
      if (s.startsWith(fence) && [...s].every((c) => c === fence[0]))
        fence = "";
      continue;
    }
    fence = s.match(/^(?:\x60{3,}|~{3,})/)?.[0] || "";
    const match = lines[i].match(
      /^- \[ \] ([A-Za-z0-9][A-Za-z0-9.-]{0,63}) (.+)$/,
    );
    if (!match) continue;
    const start = i,
      fields = new Map();
    while (/^ {2}[^:]+: /.test(lines[i + 1] || "")) {
      const line = lines[++i],
        j = line.indexOf(": "),
        key = line.slice(2, j);
      check(!fields.has(key), "Повтор поля в задаче " + match[1]);
      fields.set(key, line.slice(j + 2));
    }
    items.push({ id: match[1], title: match[2], start, end: i, fields });
  }
  check(!fence, "Закройте блок кода в плане.");
  return { items, lines };
}
function field(value, max = 480) {
  check(
    typeof value === "string" &&
      value.trim() &&
      value.length <= max &&
      !/[\p{Cc}\u2028\u2029]/u.test(value) &&
      !/^<.*>$/.test(value.trim()),
    "Проверьте текст. Нужна одна непустая строка до " + max + " знаков.",
  );
  return value.trim();
}
function readiness(get, states, state) {
  const allowed = new Set(
    "код, тесты, сборка, установка, staging, production, интеграция, пользователь".split(
      ", ",
    ),
  );
  const split = (key) =>
    (get(key) || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const gates = split("gates");
  const confirmed = split("confirmed");
  if (
    gates.some((g) => !allowed.has(g)) ||
    new Set(gates).size !== gates.length ||
    confirmed.some((g) => !gates.includes(g)) ||
    new Set(confirmed).size !== confirmed.length
  )
    return "Проверьте этапы готовности.";
  if (
    (confirmed.length ||
      [states.review, states.paused, states.blocked, states.cancelled].includes(
        state,
      )) &&
    !get("evidence")
  )
    return "Укажите результат проверки или причину остановки.";
  if (
    state === "Готово" &&
    (!gates.length ||
      gates.some((g) => !confirmed.includes(g)) ||
      get("limitation") ||
      !get("acceptance") ||
      !get("evidence"))
  )
    return "Заполните условия, подтвердите все этапы и устраните ограничение.";
  return "";
}
function save(data, contract) {
  const { states, fields: f, priorities } = contract;
  check(states.inbox && f.assignee, "Обновите стандарт проекта перед записью.");
  const adding = data.action === "add";
  check(adding || data.action === "edit", "Неизвестное действие.");
  // A personal capture destination is selected by the trusted server and scoped by versions.
  const personal = !cli && fs.existsSync(join(root, ".owner-only"));
  const file = adding && !personal ? target : data.file;
  if (!cli) check(data.revision === request.versions[file], "Обновите план.");
  check(
    typeof file === "string" &&
      (!request || Object.hasOwn(request.versions, file)),
    "Обновите план.",
  );
  const paths = pages();
  check(
    contract.format === 1,
    "Проверьте совместимость инструмента с версией стандарта.",
  );
  check(
    paths.includes(file),
    "План недоступен. Проверьте проект и исключения Git.",
  );
  const path = pathOf(file);
  const lock = join(root, ".git", "orbit-plan-write.lock");
  check(
    fs.lstatSync(join(root, ".git")).isDirectory(),
    "Нужен корень приложения с каталогом Git.",
  );
  const fd = fs.openSync(lock, "wx");
  const temp = path + "." + randomUUID() + ".tmp";
  try {
    const before = read(file);
    check(
      cli || hash(before) === data.revision,
      "План изменился. Обновите список, затем повторите действие.",
    );
    const { items, lines } = rows(before);
    const eol = before.includes("\r\n") ? "\r\n" : "\n";
    check(!before.includes("<<<<<<< "), "Сначала разрешите конфликт Git.");
    const id = adding ? "T-" + randomUUID().slice(0, 8) : data.id;
    const matches = items.filter((item) => item.id === id);
    check(
      adding ? matches.length === 0 : matches.length === 1,
      "Задача изменилась или повторяется. Обновите план.",
    );
    const item = matches[0];
    const fields = item?.fields || new Map();
    const title = field(data.title, 350);
    const state = adding ? states.inbox : data.state,
      priority = adding ? "P2" : data.priority;
    const cancelled = !!states.cancelled && state === states.cancelled;
    const done = state === "Готово" || cancelled;
    check(
      (done || Object.values(states).includes(state)) &&
        priorities.includes(priority),
      "Проверьте состояние и приоритет.",
    );
    fields.set(f.state, state);
    fields.set(f.priority, priority);
    if (!adding) {
      check(
        !item.title.endsWith("…") && item.title.length <= 350,
        "Для длинного заголовка откройте файл в редакторе.",
      );
      for (const key of [
        "next",
        "acceptance",
        "assignee",
        "evidence",
        "gates",
        "confirmed",
        "limitation",
      ]) {
        if (data[key] === undefined || !f[key]) continue;
        const limit = key === "evidence" ? 4096 : 480;
        if (fields.get(f[key])?.length > limit)
          check(
            data[key] === fields.get(f[key]),
            "Для длинного поля откройте файл в редакторе.",
          );
        if (data[key] === fields.get(f[key])) continue;
        if (data[key] === "") fields.delete(f[key]);
        else fields.set(f[key], field(data[key], limit));
      }
      if (state === states.active) {
        const owner = fields.get(f.assignee)?.toLowerCase();
        check(owner, "Укажите ответственного.");
        for (const other of paths.filter(
          (p) => !personal || Object.hasOwn(request.versions, p),
        ))
          for (const task of rows(read(other)).items) {
            if (other === file && task.id === id) continue;
            check(
              task.fields.get(f.state) !== states.active ||
                task.fields.get(f.assignee)?.toLowerCase() !== owner,
              "Сначала поставьте текущую задачу исполнителя на паузу.",
            );
          }
      }
      if (f.gates) {
        const issue = readiness((key) => fields.get(f[key]), states, state);
        check(!issue, issue);
      }
      if (done && !cancelled)
        check(
          fields.has(f.evidence) && fields.has(f.acceptance),
          "Для завершения запишите критерий и фактический результат проверки.",
        );
      if (state === states.paused || state === states.blocked)
        check(
          fields.has(f.evidence),
          "Запишите результат или причину остановки.",
        );
    }
    for (const key of contract.required) {
      if (state === states.inbox && ["next", "acceptance"].includes(key))
        continue;
      if (cancelled || (done && key === "next")) continue;
      check(fields.get(f[key])?.trim(), "Заполните поле «" + f[key] + "».");
    }
    if (done)
      for (const key of ["state", "priority", "next", "assignee"])
        fields.delete(f[key]);
    if (cancelled) fields.set(f.state, state);
    const entry = [
      "- [" + (done ? "x" : " ") + "] " + id + " " + title,
      ...Array.from(fields, ([key, value]) => "  " + key + ": " + value),
    ];
    if (adding) lines.push(...(lines.at(-1) ? ["", ""] : [""]), ...entry, "");
    else lines.splice(item.start, item.end - item.start + 1, ...entry);
    const after = lines.join(eol);
    check(
      Buffer.byteLength(after) < 262144,
      "План слишком велик. Разделите изменение.",
    );
    fs.writeFileSync(temp, after, {
      flag: "wx",
      mode: fs.statSync(path).mode,
      flush: true,
    });
    check(
      pathOf(file) === path && before === read(file),
      "Файл изменился. Обновите план.",
    );
    fs.renameSync(temp, path);
    return id;
  } finally {
    fs.closeSync(fd);
    fs.rmSync(lock, { force: true });
    fs.rmSync(temp, { force: true });
  }
}
function doctor() {
  let errors = 0;
  const warn = (message) => {
    console.error(message);
    errors++;
  };
  const pkg = JSON.parse(read("package.json"));
  console.log(
    pkg.name +
      " · Node " +
      process.version +
      " · ожидается " +
      pkg.engines.node,
  );
  const [major, minor, patch] = process.versions.node.split(".").map(Number);
  const atLeast = (m, p) => minor > m || (minor === m && patch >= p);
  const ok =
    {
      "trajectory-life-tracker": major === 22 && atLeast(22, 2),
      orbit: major > 22 || (major === 22 && minor >= 17),
      "inbox-point": major === 24 && minor === 20,
      "dry-run":
        (major === 22 && atLeast(22, 3)) ||
        (major === 24 && minor >= 15) ||
        major >= 26,
    }[pkg.name] ?? major >= 22;
  if (!ok) warn("Переключите Node.js на версию проекта до установки.");
  const version = pkg.devDependencies?.["@fission-ai/openspec"];
  const installed = join(
    root,
    "node_modules/@fission-ai/openspec/package.json",
  );
  if (
    !fs.existsSync(installed) ||
    JSON.parse(fs.readFileSync(installed, "utf8")).version !== version
  )
    warn(
      "Нужен локальный OpenSpec " +
        version +
        ". В подготовленной среде выполните npm ci --ignore-scripts.",
    );
  const expected = [
    "scripts/skills.lock.json",
    "AGENTS.md",
    "docs/README.md",
    "openspec/config.yaml",
    "standard.lock.json",
    target,
    "scripts/tasks.mjs",
  ];
  const manifest = JSON.parse(read("scripts/skills.lock.json"));
  for (const [name, sha] of Object.entries(manifest)) {
    const file = ".agents/skills/" + name;
    if (hash(read(file).replaceAll("\r\n", "\n")) !== sha)
      warn("Проверьте версию " + file);
    expected.push(file);
  }
  expected.push(...pages().filter((f) => !expected.includes(f)));
  const tracked = new Set(git("ls-files", "-z", "--", ...expected).split("\0"));
  const missing = expected.filter((f) => !tracked.has(f));
  for (const file of expected) pathOf(file);
  if (missing.length)
    warn(
      "Вне индекса Git " +
        missing.length +
        " файлов. Проверьте git status, включая " +
        missing[0],
    );
  console.log("Планы: " + pages().length + ". Подробности в docs/README.md.");
  if (errors) process.exitCode = 1;
}
try {
  const c = JSON.parse(read("standard.lock.json"));
  const action = cli ? process.argv[2] : request.action;
  if (cli && action === "list") {
    for (const file of pages())
      for (const item of rows(read(file)).items) {
        console.log(
          item.id +
            " · " +
            item.fields.get(c.fields.state) +
            " · " +
            item.title +
            "\n  " +
            (item.fields.get(c.fields.next) || "Уточните при разборе") +
            " · " +
            file +
            ":" +
            (item.start + 1),
        );
      }
  } else if (cli && action === "doctor") doctor();
  else if (!cli || action === "add") {
    const id = save(
      cli ? { action, title: process.argv.slice(3).join(" ") } : request,
      c,
    );
    console.log(
      cli
        ? id +
            " · Задача сохранена на этом компьютере. Проверьте git diff и git status."
        : id,
    );
  } else throw new Error('Используйте list, doctor или add "Текст задачи".');
} catch (e) {
  console.error(
    e.code === "EEXIST"
      ? "План занят. Дождитесь окончания записи."
      : e.code
        ? "Проверьте файлы проекта и доступ к Git (" + e.code + ")."
        : e.message,
  );
  process.exitCode = 1;
}
