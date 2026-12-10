(() => {
  const home = new URL(".", document.currentScript.src);
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const openingKey = "veryloooong-section-opening";

  function pagePath(address) {
    if (!address) return null;
    const url = new URL(address, home);
    return url.origin === home.origin ? url.pathname.replace(/\/index\.html$/, "/") : null;
  }

  function findLetter(path) {
    return [...document.querySelectorAll(".letter-link")].find(link => pagePath(link.href) === path);
  }

  function rememberPosition() {
    const viewport = document.querySelector("#viewport");
    const revealed = [...viewport.querySelectorAll(".letter-link:not([hidden])")];
    history.replaceState({
      ...history.state,
      letterPosition: {
        left: viewport.scrollLeft,
        extent: viewport.scrollWidth - viewport.clientWidth,
        revealed: revealed.map(link => pagePath(link.href)),
      },
    }, "");
  }

  function restorePosition() {
    const saved = history.state?.letterPosition;
    const viewport = document.querySelector("#viewport");
    if (!saved || !viewport) return;

    for (const link of viewport.querySelectorAll(".letter-link")) {
      link.hidden = !motion.matches && !saved.revealed.includes(pagePath(link.href));
    }

    const extent = viewport.scrollWidth - viewport.clientWidth;
    viewport.scrollLeft = saved.extent ? saved.left * extent / saved.extent : saved.left;
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const link = event.target.closest("a");
    if (link?.matches(".letter-link")) {
      rememberPosition();
    } else if (
      link?.matches(".section-back")
      && pagePath(link.href) === home.pathname
      && pagePath(document.referrer) === home.pathname
      && history.length > 1
    ) {
      event.preventDefault();
      history.back();
    }
  });

  window.addEventListener("pageshow", () => {
    if (!history.state?.letterPosition) return;
    restorePosition();
    if (document.fonts.status === "loading") document.fonts.ready.then(restorePosition);
  });

  function measureOpening(letter) {
    if (!letter || letter.hidden) return null;
    const bounds = letter.getBoundingClientRect();
    if (bounds.right <= 0 || bounds.left >= innerWidth) return null;

    const { left, top, width, height } = letter.querySelector(".letter-opening").getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2, rx: width / 2, ry: height / 2 };
  }

  function nameTitle(title, until) {
    title.style.viewTransitionName = "section-title";
    const clear = () => title.style.removeProperty("view-transition-name");
    until.then(clear, clear);
  }

  function skipTransition(transition) {
    transition.ready.catch(() => {});
    transition.skipTransition();
  }

  window.addEventListener("pageswap", (event) => {
    const transition = event.viewTransition;
    if (!transition) return;
    if (motion.matches) {
      skipTransition(transition);
      return;
    }

    const destination = pagePath(event.activation?.entry?.url);
    if (pagePath(location.href) === home.pathname) {
      const letter = findLetter(destination);
      const opening = measureOpening(letter);
      if (opening) {
        try {
          sessionStorage.setItem(openingKey, JSON.stringify({ path: destination, ...opening }));
          nameTitle(letter.querySelector(".letter-name"), transition.finished);
          return;
        } catch {
          // The link still works when browser storage is unavailable.
        }
      }
    } else if (destination === home.pathname) {
      nameTitle(document.querySelector(".section-page h1"), transition.finished);
      return;
    }

    skipTransition(transition);
  });

  function readOpening() {
    try {
      const opening = JSON.parse(sessionStorage.getItem(openingKey));
      sessionStorage.removeItem(openingKey);
      return opening?.path === pagePath(location.href) ? opening : null;
    } catch {
      return null;
    }
  }

  window.addEventListener("pagereveal", (event) => {
    const transition = event.viewTransition;
    if (!transition) return;
    if (motion.matches || !transition.types) {
      skipTransition(transition);
      return;
    }

    const previous = pagePath(window.navigation?.activation?.from?.url);
    const returningHome = pagePath(location.href) === home.pathname;
    let opening;
    let title;

    if (returningHome) {
      restorePosition();
      const letter = findLetter(previous);
      opening = measureOpening(letter);
      title = letter?.querySelector(".letter-name");
    } else if (previous === home.pathname) {
      opening = readOpening();
      title = document.querySelector(".section-page h1");
    }

    if (!opening || !title) {
      skipTransition(transition);
      return;
    }

    const { x, y, rx, ry } = opening;
    const cover = Math.hypot(
      Math.max(Math.abs(x), Math.abs(innerWidth - x)),
      Math.max(Math.abs(y), Math.abs(innerHeight - y)),
    ) + 1;
    const properties = {
      "--opening-x": x,
      "--opening-y": y,
      "--opening-rx": rx,
      "--opening-ry": ry,
      "--opening-cover": cover,
    };
    for (const [property, value] of Object.entries(properties)) {
      root.style.setProperty(property, `${value}px`);
    }

    transition.types.add(returningHome ? "close-section" : "open-section");
    nameTitle(title, transition.ready);
    const clearOpening = () => {
      for (const property of Object.keys(properties)) root.style.removeProperty(property);
    };
    transition.finished.then(clearOpening, clearOpening);
  });
})();
