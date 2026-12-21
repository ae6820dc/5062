export function player(synth, usage, generate, save, state) {
  let run = null,
    started,
    spoken,
    timer,
    active;
  const now = () => performance.now();
  function checkpoint(reset = false) {
    const time = now();
    for (const [key, mark] of [
      ["autoMs", started],
      ["speechMs", spoken],
    ]) {
      if (mark != null && !reset) usage[key] += time - mark;
    }
    if (started != null) started = time;
    if (spoken != null) spoken = time;
    save();
  }
  function stop(message = "") {
    const cancel = !!run;
    run = null;
    clearTimeout(timer);
    checkpoint();
    active = started = spoken = null;
    if (cancel) synth.cancel();
    state(false, message);
  }
  function start(cfg) {
    if (run) return;
    if (!synth) return stop("A felolvasás nem támogatott.");
    const token = (run = {});
    started = now();
    function cycle() {
      if (token !== run) return;
      const pair = generate(true);
      const { order, pause, gap, rate } = cfg;
      function say(index) {
        if (token !== run) return;
        const k = order === "hu" ? index : 1 - index;
        const language = ["hu-HU", "zh-CN"][k];
        const voices = synth
          .getVoices()
          .filter(
            (v) =>
              v.lang.toLowerCase().split(/[-_]/)[0] === language.slice(0, 2) && (k === 0 || /^zh([-_](CN|Hans|SG)|$)/i.test(v.lang)),
          );
        const voice =
          voices.find((v) => v.localService && v.lang === language) ||
          voices.find((v) => v.localService) ||
          voices[0];
        if (!voice)
          return stop("Hiányzó beszédhang · " + language);
        const u = (active = new SpeechSynthesisUtterance(pair[k]));
        if (voice) u.voice = voice;
        u.lang = language;
        u.rate = rate;
        state(true, k ? "Kínai felolvasás…" : "Magyar felolvasás…");
        u.onstart = () => {
          if (active === u) spoken = now();
        };
        u.onerror = (e) => {
          if (active === u) stop("Felolvasási hiba · " + e.error);
        };
        u.onend = () => {
          if (active !== u || token !== run) return;
          active = null;
          if (index) usage.complete++;
          checkpoint();
          spoken = null;
          state(true, "Szünet…");
          timer = setTimeout(
            index ? cycle : () => say(1),
            1000 * (index ? gap : pause),
          );
        };
        try {
          synth.speak(u);
        } catch {
          stop("Nem indítható a felolvasás.");
        }
      }
      say(0);
    }
    cycle();
  }
  return {
    start,
    stop,
    checkpoint,
    get running() {
      return !!run;
    },
  };
}
