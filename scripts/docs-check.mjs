// Portable read-only checks. Never import or execute code from the inspected project.
import console from "node:console";
import process from "node:process";
import { readFileSync, realpathSync, lstatSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

export function digest(text) {
  return createHash("sha256")
    .update(text.replaceAll("\r\n", "\n"))
    .digest("hex");
}
export function audit(root) {
  const git = (...args) =>
    execFileSync("git", ["--no-optional-locks", "-C", root, ...args], {
      encoding: "utf8",
      windowsHide: true,
      maxBuffer: 16000000,
    });
  const errors = [],
    warnings = [];
  const tracked = new Set(git("ls-files", "-z").split("\0").filter(Boolean));
  function read(f) {
    const path = join(root, f);
    if (
      !tracked.has(f) ||
      !lstatSync(path, { throwIfNoEntry: false })?.isFile() ||
      realpathSync.native(path) !== path
    ) {
      throw Error("Нет обычного файла в Git: " + f);
    }
    return readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  }
  const json = (f) => JSON.parse(read(f));
  const spec = json("standard.lock.json"),
    meta = json("docs/project.json"),
    bundle = json("scripts/docs.lock.json");
  const ref =
    git("rev-parse", "--revs-only", "HEAD").trim().slice(0, 7) ||
    "новый проект";
  const pkg = json("package.json");
  function checkBundle() {
    const agent = read("AGENTS.md").match(
      /<!-- openspec-tasks -->[^]*?<!-- \/openspec-tasks -->/g,
    );
    if (!agent || agent.length !== 1 || digest(agent[0]) !== bundle.agent) {
      errors.push("Обновите общий блок AGENTS.md");
    }
    if (bundle.version !== spec.version) {
      errors.push("Версии комплекта и контракта расходятся");
    }
    for (const f of [
      "scripts/tasks.mjs",
      "scripts/docs-check.mjs",
      "scripts/skills.lock.json",
      "standard.lock.json",
      ".github/workflows/docs.yml",
    ]) {
      if (bundle.files[f] !== digest(read(f))) {
        errors.push("Расхождение комплекта: " + f);
      }
    }
    for (const [name, sha] of Object.entries(
      json("scripts/skills.lock.json"),
    )) {
      if (digest(read(".agents/skills/" + name)) !== sha) {
        errors.push("Расхождение навыка " + name);
      }
    }

    if (
      pkg.devDependencies?.["@fission-ai/openspec"] !== bundle.openspec ||
      pkg.scripts?.spec !== "openspec"
    ) {
      errors.push("Проверьте версию OpenSpec и npm run spec");
    }
    if (
      !/^[a-z0-9][a-z0-9-]*$/.test(meta.repository) ||
      !/^[A-Za-z0-9_-]+$/.test(meta.branch)
    ) {
      errors.push("Некорректный репозиторий или ветка");
    }
  }
  checkBundle();
  const docs = new Map(),
    edges = new Map(),
    targets = new Set();
  for (const f of tracked) {
    if (!/^(?:(?:docs|openspec)\/.+|README|AGENTS|SETUP)\.md$/.test(f)) {
      continue;
    }
    const body = read(f);
    docs.set(f, body);
    if (/^openspec\/(?:changes\/archive|archive)\//.test(f)) {
      errors.push("Архив: " + f);
    }
  }
  const entry = "docs/README.md",
    plans = [...docs.keys()].filter((f) =>
      /^openspec\/changes\/[^/]+\/tasks\.md$/.test(f),
    );
  function checkRoutes() {
    if (
      !meta.guides.includes(entry) ||
      meta.guides.length > 16 ||
      new Set(meta.guides).size !== meta.guides.length
    ) {
      errors.push("Проверьте состав руководств");
    }
    for (const f of [
      entry,
      "openspec/config.yaml",
      "openspec/changes/project-work/tasks.md",
      meta.map,
      ...meta.guides,
    ]) {
      read(f);
    }
    for (const f of [meta.map, ...meta.guides]) {
      if (!/^docs\/(?:[\w-]+\/)*[\w.-]+\.md$/.test(f) || !docs.has(f)) {
        errors.push("Неверный путь инструкции " + f);
      }
    }
    for (const [role, section] of Object.entries(meta.routes)) {
      const [file, title] = section.split("#");
      if (
        !meta.guides.includes(file) ||
        !title ||
        section !== file + "#" + title ||
        !docs
          .get(file)
          ?.split("\n")
          .includes("## " + title)
      ) {
        errors.push("Не найден раздел " + role + " · " + section);
      }
    }
    for (const key of ["start", "restart", "diagnostics", "restore", "tasks"]) {
      if (!meta.routes[key]) {
        errors.push("Нет действия " + key);
      }
    }
  }
  checkRoutes();
  function withoutCode(body) {
    return body.replace(/^(```|~~~)[^]*?^\1/gm, "");
  }
  function checkLinks(file, body) {
    const stripped = withoutCode(body);
    const links = new Set();
    edges.set(file, links);
    for (const m of stripped.matchAll(/!?\[[^\]\n]*\]\(<?([^\n<>]+?)>?\)/g)) {
      const link = m[1].replace(/\s+"[^"]*"$/, "");
      if (/^(?:[a-z]+:|\/\/|\{)/i.test(link)) {
        continue;
      }
      const [to, h] = decodeURIComponent(link).split("#");
      const t = to
        ? posix.normalize(
            to.startsWith("/")
              ? to.slice(1)
              : posix.join(posix.dirname(file), to.split("?")[0]),
          )
        : file;
      if (
        !tracked.has(t) &&
        ![".", ".."].includes(t) &&
        ![...tracked].some((k) => k.startsWith(t.replace(/\/$/, "") + "/"))
      ) {
        errors.push(file + " → " + link);
      }
      if (docs.has(t)) {
        links.add(t);
        if (
          h &&
          ![...docs.get(t).matchAll(/^#+\s+(.+)$/gm)].some(
            (z) =>
              z[1]
                .trim()
                .toLowerCase()
                .replace(/[^\p{L}\p{N}\- _]/gu, "")
                .replace(/ /g, "-") === h,
          ) &&
          !docs.get(t).includes('"' + h + '"')
        ) {
          errors.push(file + " → #" + h);
        }
      }
    }
    for (const m of body.matchAll(/\bnpm(?:\.cmd)? run ([\w:-]+)/g)) {
      if (!pkg.scripts?.[m[1]] && file.startsWith("docs/")) {
        warnings.push(file + " · проверьте команду " + m[1]);
      }
    }
  }
  for (const [file, body] of docs) {
    checkLinks(file, body);
  }
  function checkNavigation() {
    const seen = new Set([entry]);
    for (const f of seen) {
      for (const link of edges.get(f) || []) {
        seen.add(link);
      }
    }
    for (const f of [
      meta.map,
      ...meta.guides,
      ...plans,
      ...[...docs.keys()].filter((f) => f.startsWith("openspec/specs/")),
    ]) {
      if (!seen.has(f)) {
        errors.push("Нет перехода из карты: " + f);
      }
    }
    if (
      ![...docs.keys()].some((f) => /^openspec\/specs\/[^/]+\/spec.md$/.test(f))
    ) {
      errors.push("Нет действующей спецификации");
    }
  }
  checkNavigation();
  const ids = new Set();
  function checkPlan(f) {
    const dir = posix.dirname(f);
    if (
      !docs.has(dir + "/proposal.md") ||
      ![...docs.keys()].some((p) => p.startsWith(dir + "/specs/"))
    ) {
      errors.push("Не хватает цели или сценариев: " + dir);
    }
    const lines = withoutCode(docs.get(f)).split("\n");
    for (let i = 0; i < lines.length; i++) {
      const m = /^- \[([xX ])\] (\S+) (.+)/.exec(lines[i]);
      if (!m) {
        continue;
      }
      const [, state, id, title] = m;
      const place = f + ":" + (i + 1) + " " + id + " ";
      if (ids.has(id)) {
        errors.push(place + "повтор ID");
      }
      ids.add(id);
      const fields = new Map();
      for (let j = i + 1; j < lines.length; j++) {
        const pair = /^ {2}([^:]+): (.*)$/.exec(lines[j]);
        if (!pair) {
          break;
        }
        if (fields.has(pair[1])) {
          errors.push(place + "повтор поля");
        }
        fields.set(pair[1], pair[2].trim());
      }
      checkRow((k) => fields.get(spec.fields[k]), title, state, place);
    }
  }
  function checkRow(get, title, state, place) {
    const closed = state !== " ";
    const cancelled = get("state") === spec.states.cancelled;
    if (closed && get("state") && !cancelled && get("state") !== "Готово") {
      errors.push(place + "закрытая задача с открытым статусом");
    }
    if (!closed) {
      validateOpen(get, place, title, cancelled);
    }
    function validateOpen(get, place, title, cancelled) {
      if (title.length > 350) {
        errors.push(place + "длинный заголовок");
      }
      if (
        !Object.values(spec.states).includes(get("state")) ||
        cancelled ||
        !spec.priorities.includes(get("priority"))
      ) {
        errors.push(place + "статус или приоритет");
      }
      if (
        get("state") !== spec.states.inbox &&
        (!get("next") || !get("acceptance"))
      ) {
        errors.push(place + "нет шага или приёмки");
      }
      if (get("state") === spec.states.active && !get("assignee")) {
        errors.push(place + "нет исполнителя");
      }
    }
    if (
      !closed ||
      cancelled ||
      get("gates") ||
      get("confirmed") ||
      get("limitation")
    ) {
      const issue = readiness(
        get,
        spec.states,
        closed && !cancelled ? "Готово" : get("state"),
      );
      if (issue) {
        errors.push(place + issue);
      }
    }
    for (const k of [
      "next",
      "acceptance",
      "assignee",
      "limitation",
      "confirmed",
      "gates",
      "evidence",
    ]) {
      if (get(k)?.length > (k === "evidence" ? 4096 : 480)) {
        errors.push(place + "длинное поле " + k);
      }
    }
    if (!closed && get("dependency")) {
      targets.add(get("dependency"));
    }
  }
  for (const f of plans) {
    checkPlan(f);
  }
  function checkSource(pair) {
    if (!docs.has(pair.page)) {
      errors.push("Не найдена инструкция " + pair.page);
    }
    if (!pair.paths.every((p) => tracked.has(p))) {
      errors.push("Не найден исходник для " + pair.page);
    }
    if (!/^[a-f0-9]{7,40}$/.test(pair.revision)) {
      throw Error("Проверьте SHA");
    }
    try {
      if (
        git("diff", "--name-only", pair.revision, "--", ...pair.paths).trim()
      ) {
        warnings.push(
          "Сверить изменения с " + pair.page + " от " + pair.revision,
        );
      }
    } catch {
      warnings.push("В этой копии нет истории для " + pair.page);
    }
  }
  for (const pair of meta.watch || []) {
    checkSource(pair);
  }
  return {
    repository: meta.repository,
    branch: meta.branch,
    ref,
    plans: plans.length,
    ids,
    targets,
    errors,
    warnings: [...new Set(warnings)],
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const r = audit(dirname(dirname(fileURLToPath(import.meta.url))));
    console.log(
      r.repository +
        " · " +
        r.ref +
        " · планов " +
        r.plans +
        " · ID " +
        r.ids.size,
    );
    for (const w of r.warnings) {
      console.warn(w);
    }
    for (const e of r.errors) {
      console.error(e);
    }
    if (r.errors.length) {
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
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
  ) {
    return "Проверьте этапы готовности.";
  }
  if (
    (confirmed.length ||
      [states.review, states.paused, states.blocked, states.cancelled].includes(
        state,
      )) &&
    !get("evidence")
  ) {
    return "Укажите результат проверки или причину остановки.";
  }
  if (
    state === "Готово" &&
    (!gates.length ||
      gates.some((g) => !confirmed.includes(g)) ||
      get("limitation") ||
      !get("acceptance") ||
      !get("evidence"))
  ) {
    return "Заполните условия, подтвердите все этапы и устраните ограничение.";
  }
  return "";
}
