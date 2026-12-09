const introKey = "veryloooong-intro-seen";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function hasSeenIntro() {
  try {
    return localStorage.getItem(introKey) === "true";
  } catch {
    return false;
  }
}

function cubicBezier(progress, x1, y1, x2, y2) {
  if (progress === 0 || progress === 1) return progress;

  function coordinate(t, first, second) {
    const remaining = 1 - t;
    return 3 * remaining ** 2 * t * first + 3 * remaining * t ** 2 * second + t ** 3;
  }

  // Find the curve point whose x-coordinate matches the elapsed progress.
  let left = 0;
  let right = 1;
  for (let step = 0; step < 20; step += 1) {
    const t = (left + right) / 2;
    if (coordinate(t, x1, x2) < progress) left = t;
    else right = t;
  }

  return coordinate((left + right) / 2, y1, y2);
}

function setupOceanBackground() {
  const video = document.querySelector("#ocean-video");
  const toggle = document.querySelector(".ocean-toggle");
  let pausedByVisitor = false;

  function updatePlayback() {
    toggle.hidden = reducedMotion.matches || Boolean(video.error);
    if (toggle.hidden || pausedByVisitor) {
      video.pause();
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

    if (replay.hidden) {
      const scrollEnd = viewport.scrollWidth - viewport.clientWidth;
      if (scrollEnd > 0 && scrollLeft >= scrollEnd - 1) replay.hidden = false;
    }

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
  }
}, { once: true });

async function runIntro(viewport, replay, labels, fadeFirst = false) {
  if (reducedMotion.matches || replay.getAttribute("aria-disabled") === "true") return;

  const root = document.documentElement;
  const word = viewport.querySelector("h1");
  const interaction = new AbortController();
  const { signal } = interaction;
  const greetingTime = 620;
  const revealTime = 1850;
  const returnStart = greetingTime + revealTime + 240;
  const returnTime = 1150;
  const restoreReplayFocus = document.activeElement === replay;
  let frame;
  let start;

  replay.setAttribute("aria-disabled", "true");

  function finish() {
    interaction.abort();
    cancelAnimationFrame(frame);
    root.classList.remove("intro-fading", "intro-running");
    word.style.removeProperty("--unrevealed");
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

    if (elapsed >= greetingTime) {
      const scrollEnd = viewport.scrollWidth - viewport.clientWidth;
      // const revealed = ease(Math.min(1, (elapsed - greetingTime) / revealTime));
      const revealProgress = Math.min(1, (elapsed - greetingTime) / revealTime);
      const revealed = cubicBezier(revealProgress, .9, .1, .45, .9);
      const hidden = 1 - revealed;
      word.style.setProperty("--unrevealed", `${hidden * 100}%`);

      if (elapsed < returnStart) {
        viewport.scrollLeft = Math.max(0, scrollEnd - word.offsetWidth * hidden);
      } else {
        viewport.scrollLeft = scrollEnd * (1 - ease((elapsed - returnStart) / returnTime));
      }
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
