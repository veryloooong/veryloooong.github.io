(() => {
  const canvas = document.querySelector(".ocean-tiles");
  const context = canvas.getContext("2d");
  if (!context) return;

  const root = document.documentElement;
  const video = document.querySelector("#ocean-video");
  const poster = new Image();
  poster.src = video.poster;
  const motion = typeof reducedMotion !== "undefined"
    ? reducedMotion
    : matchMedia("(prefers-reduced-motion: reduce)");
  const tileSize = parseFloat(getComputedStyle(canvas).getPropertyValue("--ocean-tile-size"));
  if (!(tileSize > 0)) return;

  const radius = 2.5;
  const reach = Math.floor(radius);
  const duration = 550;
  const riseTime = 60;
  const fallTime = duration - riseTime;
  const activeTiles = new Map();
  const offsets = [];
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const distance = Math.hypot(dx, dy);
      if (distance <= radius) {
        offsets.push({ dx, dy, strength: 1 - .65 * distance / radius });
      }
    }
  }

  const live = [];
  let boundsLeft = 0;
  let boundsTop = 0;
  let width = 0;
  let height = 0;
  let ratio = 1;
  let backgroundColor = "";
  let strokeColor = "";
  let videoOpacity = 1;
  let dirtyRect = null;
  let lastTile = -1;
  let frame;
  let useBitmap = typeof createImageBitmap === "function";
  let bitmapPending = false;
  let frameVersion = 0;
  let cachedFrameKey;
  let cachedFrame;
  let fallbackContext;

  function updateMetrics() {
    const rect = canvas.getBoundingClientRect();
    boundsLeft = rect.left;
    boundsTop = rect.top;
    width = rect.width;
    height = rect.height;
    // Limit the backing buffer on high-density displays for a full-screen effect.
    ratio = Math.min(devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      dirtyRect = null;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function updateStyle() {
    const palette = getComputedStyle(root);
    backgroundColor = palette.backgroundColor;
    strokeColor = palette.color;
    videoOpacity = Number(getComputedStyle(video).opacity);
  }

  function clearVideoFrame() {
    frameVersion += 1;
    cachedFrame?.close?.();
    cachedFrame = undefined;
    cachedFrameKey = undefined;
  }

  function invalidateVideoFrame() {
    frameVersion += 1;
    cachedFrameKey = undefined;
  }

  async function captureBitmap(key) {
    bitmapPending = true;
    const version = frameVersion;
    try {
      const bitmap = await createImageBitmap(video);
      if (version !== frameVersion) {
        bitmap.close();
        return;
      }
      cachedFrame?.close?.();
      cachedFrame = bitmap;
      cachedFrameKey = key;
    } catch {
      useBitmap = false;
    } finally {
      bitmapPending = false;
    }
  }

  function getVideoFrame() {
    const quality = video.getVideoPlaybackQuality?.();
    const key = quality?.totalVideoFrames ? quality.totalVideoFrames - quality.droppedVideoFrames : video.currentTime;
    if (cachedFrameKey === key) return cachedFrame;

    // Share one snapshot across tile draws to avoid repeatedly sampling the video element.
    if (useBitmap) {
      if (!bitmapPending) captureBitmap(key);
      return cachedFrame;
    }

    fallbackContext ??= document.createElement("canvas").getContext("2d");
    if (!fallbackContext) return poster;

    const snapshot = fallbackContext.canvas;
    if (snapshot.width !== video.videoWidth) snapshot.width = video.videoWidth;
    if (snapshot.height !== video.videoHeight) snapshot.height = video.videoHeight;
    fallbackContext.drawImage(video, 0, 0);
    cachedFrame?.close?.();
    cachedFrame = snapshot;
    cachedFrameKey = key;
    return cachedFrame;
  }

  function draw(now) {
    frame = undefined;
    const animate = !root.classList.contains("theme-changing");

    const nextRatio = Math.min(devicePixelRatio || 1, 2);
    if (nextRatio !== ratio || !width || !height) updateMetrics();

    if (dirtyRect) {
      context.clearRect(dirtyRect.x, dirtyRect.y, dirtyRect.w, dirtyRect.h);
      dirtyRect = null;
    }
    if (!activeTiles.size) return;

    const source = video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
      ? getVideoFrame() ?? poster
      : poster;
    const sourceWidth = source === poster ? poster.naturalWidth : source.width;
    const sourceHeight = source === poster ? poster.naturalHeight : source.height;

    if (!width || !height || !sourceWidth || !sourceHeight) {
      if (source === poster && !poster.complete) {
        if (animate) frame = requestAnimationFrame(draw);
      } else {
        activeTiles.clear();
      }
      return;
    }

    let liveCount = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;

    for (const [key, tile] of activeTiles) {
      const { x, y, start, strength } = tile;
      const elapsed = Math.max(0, now - start);
      if (elapsed >= duration || x >= width || y >= height) {
        activeTiles.delete(key);
        continue;
      }

      const tileWidth = Math.min(tileSize, width - x);
      const tileHeight = Math.min(tileSize, height - y);
      const intensity = strength * (elapsed < riseTime ? elapsed / riseTime : (duration - elapsed) / fallTime);
      const inset = .11 * intensity;
      const dx = tileWidth * inset;
      const dy = tileHeight * inset;

      const base = liveCount * 9;
      live[base] = x;
      live[base + 1] = y;
      live[base + 2] = tileWidth;
      live[base + 3] = tileHeight;
      live[base + 4] = x + dx;
      live[base + 5] = y + dy;
      live[base + 6] = tileWidth - 2 * dx;
      live[base + 7] = tileHeight - 2 * dy;
      live[base + 8] = intensity;
      liveCount += 1;

      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x + tileWidth > maxX) maxX = x + tileWidth;
      if (y + tileHeight > maxY) maxY = y + tileHeight;
    }

    if (!liveCount) return;

    const dirtyX = Math.max(0, minX - 1);
    const dirtyY = Math.max(0, minY - 1);
    dirtyRect = {
      x: dirtyX,
      y: dirtyY,
      w: Math.min(width, maxX + 1) - dirtyX,
      h: Math.min(height, maxY + 1) - dirtyY,
    };

    // Match the video's centered object-fit: cover crop.
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const invScale = 1 / scale;
    const left = (sourceWidth - width * invScale) / 2;
    const top = (sourceHeight - height * invScale) / 2;
    const end = liveCount * 9;

    context.fillStyle = backgroundColor;
    context.globalAlpha = 1;
    for (let i = 0; i < end; i += 9) {
      context.fillRect(live[i], live[i + 1], live[i + 2], live[i + 3]);
    }

    context.globalAlpha = videoOpacity;
    for (let i = 0; i < end; i += 9) {
      context.drawImage(
        source,
        left + live[i] * invScale,
        top + live[i + 1] * invScale,
        live[i + 2] * invScale,
        live[i + 3] * invScale,
        live[i + 4],
        live[i + 5],
        live[i + 6],
        live[i + 7],
      );
    }

    context.strokeStyle = strokeColor;
    context.lineWidth = 2;
    for (let i = 0; i < end; i += 9) {
      const drawWidth = live[i + 6];
      const drawHeight = live[i + 7];
      if (drawWidth > 2 && drawHeight > 2) {
        context.globalAlpha = .95 * live[i + 8];
        context.strokeRect(live[i + 4] + 1, live[i + 5] + 1, drawWidth - 2, drawHeight - 2);
      }
    }
    context.globalAlpha = 1;

    if (animate && activeTiles.size) frame = requestAnimationFrame(draw);
  }

  function react({ clientX, clientY }) {
    if (motion.matches || root.classList.contains("theme-changing")) return;
    const x = clientX - boundsLeft;
    const y = clientY - boundsTop;
    if (x < 0 || y < 0 || x >= width || y >= height) return;

    const column = Math.floor(x / tileSize);
    const row = Math.floor(y / tileSize);
    const key = (row << 16) | column;
    if (key === lastTile) return;
    lastTile = key;

    const start = performance.now();
    for (let i = 0; i < offsets.length; i += 1) {
      const { dx, dy, strength } = offsets[i];
      const tileColumn = column + dx;
      const tileRow = row + dy;
      if (tileColumn < 0 || tileRow < 0) continue;

      const tileX = tileColumn * tileSize;
      const tileY = tileRow * tileSize;
      if (tileX >= width || tileY >= height) continue;

      const tileKey = (tileRow << 16) | tileColumn;
      const active = activeTiles.get(tileKey);
      if (active && start - active.start < duration && active.strength >= strength) continue;

      activeTiles.set(tileKey, { x: tileX, y: tileY, start, strength });
    }
    frame ??= requestAnimationFrame(draw);
  }

  function endGesture() {
    lastTile = -1;
  }

  function reactToTouch(event) {
    if (event.touches.length === 1) react(event.touches[0]);
  }

  updateMetrics();
  updateStyle();

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(updateMetrics).observe(canvas);
  }
  window.addEventListener("resize", updateMetrics, { passive: true });
  new MutationObserver((records) => {
    const themeChanged = records.some(record => record.attributeName === "data-theme");
    if (themeChanged) updateStyle();
    if (root.classList.contains("theme-changing")) {
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
        frame = undefined;
      }
      // Paint the incoming palette before the sweep reveals these tiles.
      if (themeChanged && (activeTiles.size || dirtyRect)) draw(performance.now());
    } else if (activeTiles.size || dirtyRect) {
      frame ??= requestAnimationFrame(draw);
    }
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });

  window.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") react(event);
  }, { passive: true });
  root.addEventListener("pointerleave", endGesture);
  window.addEventListener("touchstart", reactToTouch, { passive: true });
  window.addEventListener("touchmove", reactToTouch, { passive: true });
  window.addEventListener("touchend", endGesture);
  window.addEventListener("touchcancel", endGesture);
  video.addEventListener("emptied", clearVideoFrame);
  video.addEventListener("seeked", invalidateVideoFrame);
  motion.addEventListener("change", () => {
    activeTiles.clear();
    endGesture();
    if (dirtyRect) frame ??= requestAnimationFrame(draw);
  });
})();
