const introKey = "veryloooong-intro-seen";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function hasSeenIntro() {
  try {
    return localStorage.getItem(introKey) === "true";
  } catch {
    return false;
  }
}

function setupOceanBackground() {
  const video = document.querySelector("#ocean-video");
  const toggle = document.querySelector(".ocean-toggle");
  let pausedByVisitor = false;

  function updatePlayback() {
    toggle.hidden = reducedMotion.matches || Boolean(video.error);
    if (toggle.hidden || pausedByVisitor) {
      video.pause();
      if (reducedMotion.matches && video.hasAttribute("src")) {
        video.removeAttribute("src");
        video.load();
      }
      return;
    }

    if (!video.hasAttribute("src")) video.src = video.dataset.src;
    video.play().catch(() => {});
  }

  function updateLabel() {
    toggle.textContent = video.paused ? "Play waves" : "Pause waves";
  }

  toggle.addEventListener("click", () => {
    pausedByVisitor = !video.paused;
    updatePlayback();
  });
  video.addEventListener("play", updateLabel);
  video.addEventListener("pause", updateLabel);
  video.addEventListener("error", updatePlayback);
  reducedMotion.addEventListener("change", updatePlayback);
  window.addEventListener("pagehide", ({ persisted }) => {
    if (persisted) video.pause();
  });
  window.addEventListener("pageshow", ({ persisted }) => {
    if (persisted) updatePlayback();
  });
  updatePlayback();
}

const playOnLoad = !reducedMotion.matches && !history.state?.letterPosition && !hasSeenIntro();
if (playOnLoad) {
  document.documentElement.classList.add("intro-running");
}

document.addEventListener("DOMContentLoaded", () => {
  setupOceanBackground();
  const viewport = document.querySelector("#viewport");
  const replay = viewport.querySelector(".replay");
  const scrollBack = document.querySelector(".scroll-back");
  const labels = viewport.querySelectorAll(".letter-link");
  let previousLeft = viewport.scrollLeft;

  function revealLabels() {
    for (const label of labels) label.hidden = false;
  }

  reducedMotion.addEventListener("change", ({ matches }) => {
    if (matches) revealLabels();
  });
  replay.addEventListener("click", () => runIntro(viewport, replay, labels, true));
  scrollBack.addEventListener("click", () => {
    viewport.focus({ preventScroll: true });
    viewport.scrollTo({ left: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  });
  viewport.addEventListener("scroll", () => {
    const scrollLeft = viewport.scrollLeft;
    const distance = scrollLeft - previousLeft;
    previousLeft = scrollLeft;
    const showScrollBack = scrollLeft > 1;
    scrollBack.classList.toggle("is-visible", showScrollBack);
    scrollBack.inert = !showScrollBack;

    if (distance <= 0 || document.documentElement.classList.contains("intro-running")) return;
    const viewportCenter = viewport.getBoundingClientRect().left + viewport.clientWidth / 2;
    for (const label of labels) {
      if (!label.hidden) continue;
      const { left, width } = label.parentElement.getBoundingClientRect();
      const center = left + width / 2;
      if (center <= viewportCenter && center + distance >= viewportCenter) label.hidden = false;
    }
  }, { passive: true });

  if (playOnLoad && !reducedMotion.matches) {
    runIntro(viewport, replay, labels);
  } else {
    document.documentElement.classList.remove("intro-running");
    replay.hidden = false;
    if (reducedMotion.matches) revealLabels();
  }
}, { once: true });

async function runIntro(viewport, replay, labels, fadeFirst = false) {
  if (reducedMotion.matches || replay.getAttribute("aria-disabled") === "true") return;

  const root = document.documentElement;
  const wordmark = viewport.querySelector(".wordmark");
  const caret = wordmark.querySelector(".typing-caret");
  const characterCount = wordmark.querySelector("h1").textContent.length;
  const interaction = new AbortController();
  const { signal } = interaction;
  const greetingTime = 620;
  const characterTime = 90;
  const typingEnd = greetingTime + characterCount * characterTime;
  const blinkTime = 160;
  const returnStart = typingEnd + 3 * blinkTime;
  const returnTime = 1150;
  const scrollPadding = 24;
  const restoreReplayFocus = document.activeElement === replay;
  let frame;
  let start;
  let typed = 0;
  let returnFrom;

  replay.setAttribute("aria-disabled", "true");

  function finish() {
    interaction.abort();
    cancelAnimationFrame(frame);
    root.classList.remove("intro-fading", "intro-running");
    wordmark.style.removeProperty("--typed-width");
    caret.style.removeProperty("visibility");
    replay.hidden = false;
    replay.removeAttribute("aria-disabled");
    try {
      localStorage.setItem(introKey, "true");
    } catch {
      // The intro still works when browser storage is unavailable.
    }
  }

  function ease(progress) {
    return progress * progress * (3 - 2 * progress);
  }

  function animate(now) {
    start ??= now;
    const elapsed = now - start;

    if (elapsed >= returnStart + returnTime) {
      viewport.scrollLeft = 0;
      finish();
      for (const label of labels) label.hidden = false;
      if (restoreReplayFocus && document.activeElement === viewport && !replay.hidden) {
        replay.focus({ preventScroll: true });
      }
      return;
    }

    if (elapsed >= greetingTime && typed < characterCount) {
      const next = Math.min(characterCount, Math.floor((elapsed - greetingTime) / characterTime));
      if (next !== typed) {
        typed = next;
        wordmark.style.setProperty("--typed-width", `${typed}ch`);
        const overflow = caret.getBoundingClientRect().right + scrollPadding - viewport.getBoundingClientRect().right;
        if (overflow > 0) viewport.scrollLeft += overflow;
      }
    }

    if (elapsed >= typingEnd) {
      const blinking = elapsed >= typingEnd + blinkTime && elapsed < typingEnd + 2 * blinkTime;
      caret.style.visibility = blinking || elapsed >= returnStart ? "hidden" : "visible";
    }

    if (elapsed >= returnStart) {
      returnFrom ??= viewport.scrollLeft;
      viewport.scrollLeft = returnFrom * (1 - ease((elapsed - returnStart) / returnTime));
    }

    frame = requestAnimationFrame(animate);
  }

  viewport.addEventListener("wheel", finish, { passive: true, signal });
  viewport.addEventListener("pointerdown", (event) => {
    if (!replay.contains(event.target)) finish();
  }, { passive: true, signal });
  viewport.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) finish();
  }, { signal });
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) {
      viewport.scrollLeft = 0;
      finish();
    }
  }, { signal });

  if (fadeFirst) {
    root.classList.add("intro-fading");
    const [fade] = viewport.querySelector("header").getAnimations();
    if (fade) await fade.finished.catch(() => {});
    if (signal.aborted) return;
  }

  viewport.scrollLeft = 0;
  root.classList.add("intro-running");
  root.classList.remove("intro-fading");
  replay.hidden = true;
  for (const label of labels) label.hidden = true;
  if (restoreReplayFocus) viewport.focus({ preventScroll: true });

  await document.fonts.ready;
  if (!signal.aborted) frame = requestAnimationFrame(animate);
}
