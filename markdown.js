(() => {
  const assets = new URL("assets/vendor/", document.currentScript.src);
  const source = document.querySelector("#markdown-source");
  const article = source.parentElement;
  const purifier = window.DOMPurify;

  function loadScript(path) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL(path, assets);
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", reject, { once: true });
      document.head.append(script);
    });
  }

  function sanitize() {
    purifier.addHook("uponSanitizeAttribute", (element, attribute) => {
      if (attribute.attrName !== "style") return;
      // Keep the alignment that Kramdown adds to Markdown table cells.
      attribute.keepAttr = ["th", "td"].includes(element.localName)
        && /^\s*text-align\s*:\s*(?:left|center|right)\s*;?\s*$/i.test(attribute.attrValue);
    });

    const fragment = purifier.sanitize(source.content.textContent, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ["style", "form", "button", "textarea", "select", "iframe", "object", "embed", "template"],
      FORBID_ATTR: ["autofocus", "contenteditable", "accesskey", "tabindex"],
      ALLOW_DATA_ATTR: false,
      RETURN_DOM_FRAGMENT: true,
    });

    for (const input of fragment.querySelectorAll("input")) {
      if (input.type === "checkbox" && input.classList.contains("task-list-item-checkbox")) {
        input.disabled = true;
      } else {
        input.remove();
      }
    }
    return fragment;
  }

  function formatMarkdown() {
    for (const image of article.querySelectorAll("img[alt]")) {
      const text = image.alt.trim();
      if (!text || image.closest("figure")?.querySelector("figcaption")) continue;

      const picture = image.closest("picture") ?? image;
      const parent = picture.parentElement;
      const media = parent.matches("a") && parent.children.length === 1 && !parent.textContent.trim()
        ? parent
        : picture;
      const wrapper = document.createElement("span");
      wrapper.className = "markdown-image";
      const caption = document.createElement("span");
      caption.className = "image-caption";
      caption.textContent = text;
      caption.setAttribute("aria-hidden", "true");
      media.before(wrapper);
      wrapper.append(media, caption);
    }

    for (const table of article.querySelectorAll("table")) {
      const wrapper = document.createElement("div");
      wrapper.className = "markdown-table";
      table.before(wrapper);
      wrapper.append(table);
    }

    for (const quote of article.querySelectorAll("blockquote")) {
      const line = quote.firstElementChild?.firstChild;
      if (line?.nodeType !== Node.TEXT_NODE) continue;
      const marker = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n|$)/.exec(line.data);
      if (!marker) continue;

      line.data = line.data.slice(marker[0].length);
      const title = document.createElement("strong");
      title.className = "alert-title";
      title.textContent = marker[1][0] + marker[1].slice(1).toLowerCase();
      quote.classList.add("markdown-alert");
      quote.prepend(title);
    }
  }

  async function renderMath() {
    const text = article.textContent;
    if (!text.includes("\\(") && !text.includes("\\[") && !/\$[^$\n]+\$/.test(text)) return;

    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = new URL("katex/katex.min.css", assets);
    document.head.append(stylesheet);
    await loadScript("katex/katex.min.js");
    await loadScript("katex/auto-render.min.js");
    window.renderMathInElement(article, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\[", right: "\\]", display: true },
        { left: "\\(", right: "\\)", display: false },
        { left: "$", right: "$", display: false },
      ],
      ignoredClasses: ["image-caption"],
      throwOnError: false,
      trust: false,
    });
  }

  async function readDiagramFont() {
    const response = await fetch(new URL("../ObelMono-VF.woff2", assets));
    if (!response.ok) throw new Error("Could not load Obel Mono.");
    const font = new Blob([await response.arrayBuffer()], { type: "font/woff2" });
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", () => resolve(reader.result), { once: true });
      reader.addEventListener("error", () => reject(reader.error), { once: true });
      reader.readAsDataURL(font);
    });
  }

  async function renderDiagrams() {
    const diagrams = [...article.querySelectorAll("pre code.language-mermaid, .language-mermaid pre code")].map(code => {
      const pre = code.closest("pre");
      return { source: code.textContent, element: pre.closest(".highlighter-rouge") ?? pre };
    });
    if (!diagrams.length) return;
    const [, fontUrl] = await Promise.all([
      loadScript("mermaid/mermaid.min.js"),
      readDiagramFont(),
      document.fonts.load('16px "Obel Mono"'),
    ]);

    const mermaid = window.mermaid;
    const root = document.documentElement;
    const fontFamily = '"Obel Mono", monospace';
    let currentTheme;
    let pending = Promise.resolve();

    async function draw(darkMode) {
      const styles = getComputedStyle(article);
      const background = styles.getPropertyValue("--background").trim();
      const foreground = styles.getPropertyValue("--foreground").trim();
      const surface = styles.getPropertyValue("--md-surface").trim();
      const border = styles.getPropertyValue("--control-border").trim();

      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        suppressErrorRendering: true,
        htmlLabels: false,
        look: "classic",
        theme: "base",
        fontFamily,
        themeVariables: {
          darkMode,
          background,
          fontFamily,
          primaryColor: surface,
          primaryBorderColor: border,
          primaryTextColor: foreground,
          lineColor: foreground,
          textColor: foreground,
          mainBkg: surface,
          nodeBorder: border,
          clusterBkg: background,
          clusterBorder: border,
          edgeLabelBackground: background,
        },
        themeCSS: "* { filter: none !important; box-shadow: none !important; text-shadow: none !important; }"
          + " .node rect, .cluster rect { rx: 0; ry: 0; }",
      });

      for (const [index, diagram] of diagrams.entries()) {
        try {
          const { svg } = await mermaid.render("markdown-diagram-" + index, diagram.source);
          const figure = document.createElement("figure");
          figure.className = "markdown-diagram";
          const image = document.createElement("img");
          const diagramImage = new DOMParser().parseFromString(svg, "image/svg+xml");
          image.alt = diagramImage.querySelector("title")?.textContent || "Mermaid diagram";
          // SVG images need the font embedded because they cannot fetch external styles or fonts.
          const fontStyle = diagramImage.createElementNS("http://www.w3.org/2000/svg", "style");
          fontStyle.textContent = '@font-face { font-family: "Obel Mono"; src: url("' + fontUrl
            + '") format("woff2"); font-weight: 100 900; }';
          diagramImage.documentElement.prepend(fontStyle);
          // An image keeps the generated SVG outside the page's interactive markup.
          image.src = "data:image/svg+xml;charset=utf-8,"
            + encodeURIComponent(new XMLSerializer().serializeToString(diagramImage));
          figure.append(image);
          diagram.element.replaceWith(figure);
          diagram.element = figure;
        } catch {
          // Keep the original code block if the diagram cannot be rendered.
        }
      }
    }

    function updateTheme() {
      if (root.classList.contains("theme-changing")) return;
      const darkMode = root.dataset.theme === "dark";
      if (darkMode === currentTheme) return;
      currentTheme = darkMode;
      pending = pending.then(() => draw(darkMode)).catch(() => {});
    }

    new MutationObserver(updateTheme).observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });
    updateTheme();
  }

  if (!purifier?.isSupported) {
    article.textContent = "This page couldn't be displayed.";
    return;
  }

  article.replaceChildren(sanitize());
  formatMarkdown();
  // Leave the TeX and diagram source readable if an optional renderer fails to load.
  renderMath().catch(() => {});
  renderDiagrams().catch(() => {});
})();
