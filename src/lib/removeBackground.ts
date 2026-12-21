const MAX_CANVAS_SIDE = 1920;
const IMGLY_TIMEOUT_MS = 45_000;

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Não foi possível gerar a imagem PNG transparente."));
    }, "image/png");
  });
}

async function decodeToCanvas(blob: Blob, maxSide?: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Contexto 2D indisponível neste navegador.");

  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    try {
      const scale =
        maxSide && Math.max(bitmap.width, bitmap.height) > maxSide
          ? maxSide / Math.max(bitmap.width, bitmap.height)
          : 1;
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally {
      bitmap.close();
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Falha ao carregar imagem para recorte."));
      el.src = objectUrl;
    });
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const scale = maxSide && Math.max(w, h) > maxSide ? maxSide / Math.max(w, h) : 1;
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Fallback nativo rápido em <canvas>: flood-fill a partir dos 4 cantos/bordas
 * removendo fundos claros/uniformes (branco, bege, cinza) com suavização (feathering) nas arestas.
 */
async function canvasFloodFillRemoveBackground(input: Blob): Promise<Blob> {
  const canvas = await decodeToCanvas(input, MAX_CANVAS_SIDE);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Contexto 2D indisponível.");

  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Amostra a cor média dos 4 cantos (blocos 4x4)
  const sampleRegions: [number, number][] = [
    [0, 0],
    [Math.max(0, width - 4), 0],
    [0, Math.max(0, height - 4)],
    [Math.max(0, width - 4), Math.max(0, height - 4)],
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  for (const [sx, sy] of sampleRegions) {
    for (let dy = 0; dy < 4 && sy + dy < height; dy++) {
      for (let dx = 0; dx < 4 && sx + dx < width; dx++) {
        const idx = ((sy + dy) * width + (sx + dx)) * 4;
        if ((data[idx + 3] ?? 255) < 16) continue;
        sumR += data[idx] ?? 255;
        sumG += data[idx + 1] ?? 255;
        sumB += data[idx + 2] ?? 255;
        count++;
      }
    }
  }

  // Se os cantos já são transparentes, devolve o PNG como está
  if (count === 0) return canvasToPngBlob(canvas);

  const bgR = sumR / count;
  const bgG = sumG / count;
  const bgB = sumB / count;

  const hardThreshold = 34;
  const softThreshold = 62;

  const colorDist = (pixelIdx: number): number => {
    const i = pixelIdx * 4;
    const dr = (data[i] ?? 0) - bgR;
    const dg = (data[i + 1] ?? 0) - bgG;
    const db = (data[i + 2] ?? 0) - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    const a = data[p * 4 + 3] ?? 255;
    if (a < 16 || colorDist(p) <= softThreshold) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  // Semeia pelas 4 bordas da imagem
  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++]!;
    const dist = colorDist(p);
    const alphaOffset = p * 4 + 3;

    if (dist <= hardThreshold) {
      data[alphaOffset] = 0;
      const x = p % width;
      const y = (p - x) / width;
      if (x > 0) tryEnqueue(x - 1, y);
      if (x + 1 < width) tryEnqueue(x + 1, y);
      if (y > 0) tryEnqueue(x, y - 1);
      if (y + 1 < height) tryEnqueue(x, y + 1);
    } else if (dist < softThreshold) {
      // Suavização nas arestas (feathering)
      const factor = (dist - hardThreshold) / (softThreshold - hardThreshold);
      data[alphaOffset] = Math.round((data[alphaOffset] ?? 255) * factor);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvasToPngBlob(canvas);
}

/**
 * Recorta automaticamente as margens 100% transparentes em volta da peça (auto-trim)
 * e retorna um File PNG ajustado ao contorno do objeto.
 */
export async function trimTransparentBounds(blob: Blob, filename = "peca-sem-fundo.png"): Promise<File> {
  const canvas = await decodeToCanvas(blob);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return new File([blob], filename, { type: "image/png", lastModified: Date.now() });
  }

  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3] ?? 0;
      if (alpha > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const baseName = filename.replace(/\.[^.]+$/, "") || "peca-sem-fundo";
  const outName = `${baseName}.png`;

  if (maxX < minX || maxY < minY) {
    const pngBlob = await canvasToPngBlob(canvas);
    return new File([pngBlob], outName, { type: "image/png", lastModified: Date.now() });
  }

  const pad = 2;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement("canvas");
  trimmed.width = sw;
  trimmed.height = sh;
  const tctx = trimmed.getContext("2d");
  if (!tctx) {
    return new File([blob], outName, { type: "image/png", lastModified: Date.now() });
  }
  tctx.clearRect(0, 0, sw, sh);
  tctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

  const trimmedBlob = await canvasToPngBlob(trimmed);
  return new File([trimmedBlob], outName, { type: "image/png", lastModified: Date.now() });
}

async function runImglyWithTimeout(input: Blob): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      removeBackground(input),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Tempo limite excedido no recorte de fundo.")), IMGLY_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Remove o fundo de uma imagem de peça (tenta @imgly/background-removal dinamicamente,
 * com fallback automático em <canvas> por flood-fill + feathering) e aplica auto-trim.
 */
export async function removeBackgroundFromFile(input: File | Blob, filename?: string): Promise<File> {
  const resolvedName = filename || (input instanceof File ? input.name : "peca-sem-fundo.png");
  let cutoutBlob: Blob;

  try {
    cutoutBlob = await runImglyWithTimeout(input);
  } catch (err) {
    console.warn("[removeBackground] @imgly/background-removal falhou; usando fallback nativo em canvas:", err);
    cutoutBlob = await canvasFloodFillRemoveBackground(input);
  }

  return trimTransparentBounds(cutoutBlob, resolvedName);
}
