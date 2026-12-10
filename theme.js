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

  function createCascade() {
    const size = parseFloat(getComputedStyle(root).getPropertyValue("--ocean-tile-size"));
    if (!(size > 0)) return null;
    const columns = Math.ceil(root.clientWidth / size);
    const rows = Math.ceil(root.clientHeight / size);
    if (!columns || !rows) return null;

    const steps = columns + rows - 1;
    const right = (columns + rows) * size;
    const bottom = rows * size;

    // Trace one fixed staircase shape and step it diagonally across the viewport.
    function polygon(shift) {
      const points = [`${right}px 0px`, `${right}px ${bottom}px`];
      for (let row = rows - 1; row >= 0; row -= 1) {
        const x = (columns + row) * size - shift;
        points.push(`${x}px ${(row + 1) * size}px`, `${x}px ${row * size}px`);
      }
      return `polygon(${points.join(", ")})`;
    }

    return {
      steps,
      frames: [
        { clipPath: polygon(0) },
        { clipPath: polygon(steps * size) },
      ],
    };
  }

  function transitionTheme() {
    if (themeTransition || reducedMotion.matches || !document.startViewTransition) {
      themeTransition?.skipTransition();
      applyTheme();
      return;
    }

    const cascade = createCascade();
    if (!cascade) {
      applyTheme();
      return;
    }

    root.classList.add("theme-changing");
    const transition = document.startViewTransition(applyTheme);
    themeTransition = transition;
    transition.ready.then(() => {
      root.animate(cascade.frames, {
        duration: 560,
        easing: `steps(${cascade.steps}, end)`,
        fill: "both",
        pseudoElement: "::view-transition-new(root)",
      });
    }).catch(() => transition.skipTransition());
    transition.finished.finally(() => {
      if (themeTransition === transition) {
        root.classList.remove("theme-changing");
        themeTransition = undefined;
      }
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
