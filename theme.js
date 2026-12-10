(() => {
  const key = "veryloooong-theme";
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  let preference;
  let toggle;
  let themeTransition;

  function applyTheme() {
    const dark = preference ? preference === "dark" : systemTheme.matches;
    root.dataset.theme = dark ? "dark" : "light";
    toggle?.setAttribute("aria-pressed", String(dark));
  }

  function cascadeFrames() {
    const size = parseFloat(getComputedStyle(root).getPropertyValue("--ocean-tile-size"));
    const columns = Math.ceil(root.clientWidth / size);
    const rows = Math.ceil(root.clientHeight / size);
    const frames = [];

    // Trace the left edge of the revealed tiles from bottom to top.
    for (let diagonal = 0; diagonal < columns + rows; diagonal += 1) {
      const points = ["100% 0", "100% 100%"];
      for (let row = rows - 1; row >= 0; row -= 1) {
        const column = Math.max(0, columns - diagonal + row);
        const x = column >= columns ? "100%" : `${column * size}px`;
        const bottom = row === rows - 1 ? "100%" : `${(row + 1) * size}px`;
        points.push(`${x} ${bottom}`, `${x} ${row * size}px`);
      }
      frames.push({ clipPath: `polygon(${points.join(", ")})`, easing: "steps(1, end)" });
    }

    return frames;
  }

  function transitionTheme() {
    if (themeTransition || reducedMotion.matches || !document.startViewTransition) {
      themeTransition?.skipTransition();
      applyTheme();
      return;
    }

    root.classList.add("theme-changing");
    themeTransition = document.startViewTransition(applyTheme);
    themeTransition.ready.then(() => {
      root.animate(cascadeFrames(), {
        duration: 560,
        fill: "both",
        pseudoElement: "::view-transition-new(root)",
      });
    }).catch(() => themeTransition?.skipTransition());
    themeTransition.finished.then(() => {
      root.classList.remove("theme-changing");
      themeTransition = undefined;
    });
  }

  function restoreTheme() {
    try {
      const saved = localStorage.getItem(key);
      preference = saved === "light" || saved === "dark" ? saved : undefined;
    } catch {
      // The toggle still works for this page when browser storage is unavailable.
    }
    applyTheme();
  }

  restoreTheme();
  systemTheme.addEventListener("change", applyTheme);
  window.addEventListener("pageshow", restoreTheme);

  document.addEventListener("DOMContentLoaded", () => {
    toggle = document.createElement("button");
    toggle.className = "theme-toggle";
    toggle.type = "button";
    toggle.textContent = "Dark mode";
    applyTheme();
    toggle.addEventListener("click", () => {
      preference = (preference ?? root.dataset.theme) === "dark" ? "light" : "dark";
      transitionTheme();
      try {
        localStorage.setItem(key, preference);
      } catch {
        // The selected theme is already applied.
      }
    });
    let controls = document.querySelector(".page-controls");
    if (!controls) {
      controls = document.createElement("div");
      controls.className = "page-controls";
      document.body.prepend(controls);
    }
    controls.append(toggle);
  }, { once: true });
})();
