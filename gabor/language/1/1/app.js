import { generator, types, lengths, levels } from "./grammar.js";
import { lexicon } from "./semantics.js";
import { player } from "./speech.js";
import { report } from "./report.js";
import { createStore } from "./storage.js";
const $ = (id) => document.getElementById(id);
const settingsKey = "f12249ca5602d9764bd05b99265bfad5",
  usageKey = "351e9248ae2bd256b62bfc4d48a245e7";
const storageKeys = [settingsKey, usageKey];
const saveStatus = $("saveStatus");
const persistence = createStore(settingsKey, (key, ok) => {
  failed[key] = !ok;
  saveStatus.textContent = Object.values(failed).some(Boolean)
    ? "A mentés nem sikerült."
    : "";
});
const failed = {};
$("start").disabled = $("next").disabled = $("menu").disabled = true;
const restored = await Promise.all(storageKeys.map((key) => persistence.load(key)));
const [savedSettings, savedUsage] = restored;
const store = (key, value) => persistence.save(key, value);
const cfg = {
  rate: 1,
  pause: 1,
  gap: 2,
  order: "hu",
  length: -1,
  level: -1,
  types: types.map((_, i) => i),
  ...savedSettings,
};
const zero = {
  generated: 0,
  manual: 0,
  auto: 0,
  complete: 0,
  speechMs: 0,
  autoMs: 0,
};
const usage = { ...zero, ...savedUsage };
const save = () => store(usageKey, usage);
let lex, next, previous;
function generate(auto = null) {
  previous = next(previous);
  [$("hu").textContent, $("en").textContent] = previous;
  usage.generated++;
  if (auto !== null) usage[auto ? "auto" : "manual"]++;
  save();
  return previous;
}
const audio = player(
  window.speechSynthesis,
  usage,
  generate,
  save,
  (on, msg) => {
    $("start").textContent = on ? "■ Leállítás" : "▶ Automatikus indítás";
    $("status").textContent = msg;
  },
);
function update() {
  store(settingsKey, cfg);
  if (lex) next = generator(lex, cfg);
}
for (const [id, items] of Object.entries({ length: lengths, level: levels })) {
  $(id).add(new Option("Mindegy", -1));
  items.forEach((s, i) => $(id).add(new Option(s, i)));
}
for (const k of ["rate", "pause", "gap", "order", "level", "length"]) {
  const input = $(k);
  input.value = cfg[k];
  input.onchange = () => {
    cfg[k] =
      k === "order"
        ? input.value
        : input.type === "number"
          ? Math.max(+input.min, Math.min(+input.max, +input.value))
          : +input.value;
    input.value = cfg[k];
    update();
  };
}
types.forEach((type, i) => {
  const label = document.createElement("label"),
    box = document.createElement("input");
  box.type = "checkbox";
  box.checked = cfg.types.includes(i);
  box.onchange = () => {
    if (!box.checked && cfg.types.length === 1) {
      box.checked = true;
      return;
    }
    cfg.types = box.checked
      ? [...cfg.types, i]
      : cfg.types.filter((v) => v !== i);
    update();
  };
  label.append(type, box);
  $("types").append(label);
});
$("start").onclick = () => (audio.running ? audio.stop() : audio.start(cfg));
$("next").onclick = () => {
  audio.stop();
  generate(false);
};
$("menu").onclick = () => $("settings").showModal();
$("close").onclick = () => $("settings").close();
$("about").onclick = () => $("info").showModal();
$("share").onclick = async () => {
  try {
    if (navigator.share)
      await navigator.share({ title: document.title, url: location.href });
    else {
      await navigator.clipboard.writeText(location.href);
      alert("Link másolva");
    }
  } catch (e) {
    if (e.name !== "AbortError") alert(location.href);
  }
};
let worker, summary;
$("stats").onclick = () => {
  audio.checkpoint();
  $("report").showModal();
  $("data").textContent = "Számítás…";
  worker = new Worker("./worker.js", { type: "module" });
  worker.onmessage = (e) => {
    summary = e.data;
    report($("data"), summary, usage);
    worker.terminate();
  };
  worker.onerror = () => ($("data").textContent = "A számítás nem sikerült.");
  worker.postMessage(cfg);
};
$("back").onclick = () => $("report").close();
$("report").onclose = () => worker?.terminate();
$("reset").onclick = () => {
  if (!confirm("Biztosan törlöd az összes használati adatot?")) return;
  Object.assign(usage, zero);
  audio.checkpoint(true);
  if (summary) report($("data"), summary, usage);
};
window.addEventListener("pagehide", () => audio.stop());
document.addEventListener("visibilitychange", () => audio.checkpoint());
function offlineFailure() {
  const retry = document.createElement("button");
  retry.textContent = "Offline mentés újrapróbálása";
  retry.onclick = () => location.reload();
  $("status").replaceChildren("Az offline mentés nem sikerült. ", retry);
}
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .then((reg) => {
      function watch() {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "redundant" && !reg.active) offlineFailure();
        });
      }
      watch();
      reg.addEventListener("updatefound", watch);
    })
    .catch(offlineFailure);
$("start").disabled = $("next").disabled = true;
try {
  lex = lexicon(await (await fetch("pairs.json")).json());
  next = generator(lex, cfg);
  generate();
  $("start").disabled = $("next").disabled = false;
} catch (e) {
  $("status").textContent = "A szótár betöltése nem sikerült.";
  console.error(e);
}
$("menu").disabled = false;
// Mirror recovered or default settings without waiting for the first edit.
store(settingsKey, cfg);
$("copy").onclick = async () => {
  const text = previous?.join("\n");
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    $("settings").close();
    $("status").textContent = "Mondatpár másolva.";
  } catch {
    prompt("Mondatpár másolása", text);
  }
};
