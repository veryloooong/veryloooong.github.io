(() => {
  const key = "veryloooong-theme";
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  let preference;
  let toggle;

  function applyTheme() {
    const dark = preference ? preference === "dark" : systemTheme.matches;
    root.dataset.theme = dark ? "dark" : "light";
    toggle?.setAttribute("aria-pressed", String(dark));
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
      preference = root.dataset.theme === "dark" ? "light" : "dark";
      applyTheme();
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
