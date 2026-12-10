(() => {
  const topButton = document.querySelector("body > .scroll-top");
  const main = document.querySelector("#section");
  const title = main.querySelector("h1");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  function updateTopButton() {
    const visible = window.scrollY > 80;
    topButton.classList.toggle("is-visible", visible);
    topButton.inert = !visible;
  }

  title.tabIndex = -1;
  topButton.addEventListener("click", () => {
    title.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: motion.matches ? "auto" : "smooth" });
  });
  window.addEventListener("scroll", updateTopButton, { passive: true });
  window.addEventListener("pageshow", updateTopButton);
  updateTopButton();

  const article = main.querySelector(".markdown-body");
  const headings = [...article.querySelectorAll("h1, h2, h3, h4, h5, h6")]
    .filter(heading => heading.textContent.trim());
  if (!headings.length) return;

  const outline = document.querySelector("body > .blog-outline");
  const details = outline.querySelector("details");
  const list = outline.querySelector("ol");
  const desktop = matchMedia("(min-width: 64rem)");
  const firstLevel = Math.min(...headings.map(heading => Number(heading.tagName[1])));
  let fragmentTarget;

  function ensureHeadingId(heading, index) {
    if (heading.id && document.getElementById(heading.id) === heading) return;
    const baseId = "blog-heading-" + (index + 1);
    let id = baseId;
    for (let suffix = 2; document.getElementById(id); suffix += 1) {
      id = baseId + "-" + suffix;
    }
    heading.id = id;
  }

  for (const [index, heading] of headings.entries()) {
    ensureHeadingId(heading, index);
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = "#" + encodeURIComponent(heading.id);
    link.textContent = heading.textContent.trim();
    item.style.setProperty("--heading-depth", Number(heading.tagName[1]) - firstLevel);
    item.append(link);
    list.append(item);
    if (link.hash === location.hash) fragmentTarget = heading;
  }

  function setOutlineVisibility() {
    details.open = desktop.matches;
  }

  list.addEventListener("click", (event) => {
    if (!desktop.matches && event.target.closest("a")) details.open = false;
  });
  desktop.addEventListener("change", setOutlineVisibility);
  setOutlineVisibility();
  outline.hidden = false;

  if (fragmentTarget) requestAnimationFrame(() => fragmentTarget.scrollIntoView());
})();
