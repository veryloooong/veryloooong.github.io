(() => {
  const canvas = document.querySelector(".ocean-tiles");
  const context = canvas.getContext("2d");
  if (!context) return;

  const video = document.querySelector("#ocean-video");
  const poster = new Image();
  poster.src = video.poster;
  const tileSize = parseFloat(getComputedStyle(canvas).getPropertyValue("--ocean-tile-size"));
  const radius = 2.5;
  const reach = Math.floor(radius);
  const duration = 550;
  const riseTime = 60;
  const activeTiles = new Map();
  let lastTile;
  let frame;
  let useBitmap = typeof createImageBitmap === "function";
  let bitmapPending = false;
  let frameVersion = 0;
  let cachedFrameKey;
  let cachedFrame;
  let fallbackContext;

  function clearVideoFrame() {
    frameVersion += 1;
    cachedFrame?.close?.();
    cachedFrame = undefined;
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
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    // Limit the backing buffer on high-density displays for a full-screen effect.
    const ratio = Math.min(devicePixelRatio, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (!activeTiles.size) return;

    const source = video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA ? getVideoFrame() : poster;
    if (!source) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const sourceWidth = source === poster ? poster.naturalWidth : source.width;
    const sourceHeight = source === poster ? poster.naturalHeight : source.height;

    if (!width || !height || !sourceWidth || !sourceHeight) {
      activeTiles.clear();
      return;
    }

    // Match the video's centered object-fit: cover crop.
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const left = (sourceWidth - width / scale) / 2;
    const top = (sourceHeight - height / scale) / 2;
    const opacity = Number(getComputedStyle(video).opacity);
    const palette = getComputedStyle(document.documentElement);
    context.fillStyle = palette.backgroundColor;
    context.strokeStyle = palette.color;
    context.lineWidth = 2;

    for (const [key, { x, y, start, strength }] of activeTiles) {
      const elapsed = Math.max(0, now - start);
      if (elapsed >= duration || x >= width || y >= height) {
        activeTiles.delete(key);
        continue;
      }

      const tileWidth = Math.min(tileSize, width - x);
      const tileHeight = Math.min(tileSize, height - y);
      const intensity = strength * (elapsed < riseTime ? elapsed / riseTime : (duration - elapsed) / (duration - riseTime));
      const inset = .11 * intensity;
      const dx = tileWidth * inset;
      const dy = tileHeight * inset;
      const drawX = x + dx;
      const drawY = y + dy;
      const drawWidth = tileWidth - 2 * dx;
      const drawHeight = tileHeight - 2 * dy;

      context.fillRect(x, y, tileWidth, tileHeight);
      context.globalAlpha = opacity;
      context.drawImage(source, left + x / scale, top + y / scale, tileWidth / scale, tileHeight / scale,
        drawX, drawY, drawWidth, drawHeight);

      if (drawWidth > 2 && drawHeight > 2) {
        context.globalAlpha = .95 * intensity;
        context.strokeRect(drawX + 1, drawY + 1, drawWidth - 2, drawHeight - 2);
      }
      context.globalAlpha = 1;
    }

    if (activeTiles.size) frame = requestAnimationFrame(draw);
  }

  function react({ clientX, clientY }) {
    if (reducedMotion.matches) return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const x = clientX - left;
    const y = clientY - top;
    if (x < 0 || y < 0 || x >= width || y >= height) return;

    const column = Math.floor(x / tileSize);
    const row = Math.floor(y / tileSize);
    const key = `${column},${row}`;
    if (key === lastTile) return;
    lastTile = key;

    const start = performance.now();
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const distance = Math.hypot(dx, dy);
        if (distance > radius) continue;

        const tileX = (column + dx) * tileSize;
        const tileY = (row + dy) * tileSize;
        if (tileX < 0 || tileY < 0 || tileX >= width || tileY >= height) continue;

        const tileKey = `${column + dx},${row + dy}`;
        const strength = 1 - .65 * distance / radius;
        const active = activeTiles.get(tileKey);
        if (active && start - active.start < duration && active.strength >= strength) continue;

        activeTiles.set(tileKey, { x: tileX, y: tileY, start, strength });
      }
    }
    frame ??= requestAnimationFrame(draw);
  }

  function endGesture() {
    lastTile = undefined;
  }

  function reactToTouch(event) {
    if (event.touches.length === 1) react(event.touches[0]);
  }

  window.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") react(event);
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", endGesture);
  window.addEventListener("touchstart", reactToTouch, { passive: true });
  window.addEventListener("touchmove", reactToTouch, { passive: true });
  window.addEventListener("touchend", endGesture);
  window.addEventListener("touchcancel", endGesture);
  video.addEventListener("emptied", clearVideoFrame);
  video.addEventListener("seeked", clearVideoFrame);
  reducedMotion.addEventListener("change", () => {
    activeTiles.clear();
    endGesture();
    frame ??= requestAnimationFrame(draw);
  });
})();
