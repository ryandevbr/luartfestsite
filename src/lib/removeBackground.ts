const MAX_PROCESS_SIDE = 1200;
const FEATHER_RANGE = 14;
const TRIM_PADDING_PX = 2;

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Não foi possível gerar a imagem PNG transparente."));
    }, "image/png");
  });
}

async function decodeToCanvas(input: Blob, maxSide?: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Contexto 2D indisponível neste navegador.");

  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(input);
    try {
      const maxDim = Math.max(bitmap.width, bitmap.height);
      const scale = maxSide && maxDim > maxSide ? maxSide / maxDim : 1;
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

  const objectUrl = URL.createObjectURL(input);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Falha ao decodificar a imagem."));
      el.src = objectUrl;
    });
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const maxDim = Math.max(w, h);
    const scale = maxSide && maxDim > maxSide ? maxSide / maxDim : 1;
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

/** Verifica se a imagem já possui transparência significativa nas bordas externas. */
export function hasTransparency(data: Uint8ClampedArray, width: number, height: number): boolean {
  let transparentCount = 0;
  let totalChecked = 0;

  const stepX = Math.max(1, Math.floor(width / 80));
  const stepY = Math.max(1, Math.floor(height / 80));

  for (let x = 0; x < width; x += stepX) {
    if ((data[(0 * width + x) * 4 + 3] ?? 255) < 200) transparentCount++;
    if ((data[((height - 1) * width + x) * 4 + 3] ?? 255) < 200) transparentCount++;
    totalChecked += 2;
  }
  for (let y = 0; y < height; y += stepY) {
    if ((data[(y * width + 0) * 4 + 3] ?? 255) < 200) transparentCount++;
    if ((data[(y * width + (width - 1)) * 4 + 3] ?? 255) < 200) transparentCount++;
    totalChecked += 2;
  }

  return totalChecked > 0 && transparentCount / totalChecked >= 0.15;
}

function trimCanvasToPngFile(canvas: HTMLCanvasElement, filename: string): Promise<File> {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const baseName = filename.replace(/\.[^.]+$/, "") || "peca-sem-fundo";
  const outName = `${baseName}.png`;

  if (!ctx) {
    return canvasToPngBlob(canvas).then(
      (blob) => new File([blob], outName, { type: "image/png", lastModified: Date.now() }),
    );
  }

  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if ((data[(rowOffset + x) * 4 + 3] ?? 0) > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return canvasToPngBlob(canvas).then(
      (blob) => new File([blob], outName, { type: "image/png", lastModified: Date.now() }),
    );
  }

  const sx = Math.max(0, minX - TRIM_PADDING_PX);
  const sy = Math.max(0, minY - TRIM_PADDING_PX);
  const sw = Math.min(width - sx, maxX - minX + 1 + TRIM_PADDING_PX * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + TRIM_PADDING_PX * 2);

  const trimmed = document.createElement("canvas");
  trimmed.width = sw;
  trimmed.height = sh;
  const tctx = trimmed.getContext("2d");
  if (!tctx) {
    return canvasToPngBlob(canvas).then(
      (blob) => new File([blob], outName, { type: "image/png", lastModified: Date.now() }),
    );
  }
  tctx.clearRect(0, 0, sw, sh);
  tctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

  return canvasToPngBlob(trimmed).then(
    (blob) => new File([blob], outName, { type: "image/png", lastModified: Date.now() }),
  );
}

/**
 * Recorta automaticamente as margens 100% transparentes em volta da peça (com margem de segurança de 2px).
 */
export async function trimTransparentBounds(blob: Blob, filename = "peca-sem-fundo.png"): Promise<File> {
  const canvas = await decodeToCanvas(blob);
  return trimCanvasToPngFile(canvas, filename);
}

/**
 * Remoção instantânea (< 150ms) de fundos claros/lisos 100% nativa em <canvas>:
 * - Redimensiona previamente para no máximo 1200px no maior lado;
 * - Se a imagem já tiver transparência nas bordas, pula o flood-fill e faz apenas o auto-trim;
 * - Flood-fill iterativo (BFS com Int32Array) partindo das 4 bordas externas com soft feathering;
 * - Preserva áreas brancas internas da peça e recorta as margens transparentes extras.
 */
export async function removeSolidBackground(
  input: File | Blob,
  tolerance = 28,
  filename?: string,
): Promise<File> {
  const resolvedName = filename || (input instanceof File ? input.name : "peca-sem-fundo.png");
  const clampedTolerance = Math.max(5, Math.min(80, Math.round(tolerance)));

  const canvas = await decodeToCanvas(input, MAX_PROCESS_SIDE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    const blob = await canvasToPngBlob(canvas);
    return new File([blob], resolvedName, { type: "image/png", lastModified: Date.now() });
  }

  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Se já é PNG recortado com transparência nas bordas, faz apenas auto-trim
  if (hasTransparency(data, width, height)) {
    return trimCanvasToPngFile(canvas, resolvedName);
  }

  // Amostra a cor média de referência nas 4 bordas externas
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sampleCount = 0;
  const stepX = Math.max(1, Math.floor(width / 60));
  const stepY = Math.max(1, Math.floor(height / 60));

  const samplePixel = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    if ((data[i + 3] ?? 255) < 20) return;
    sumR += data[i] ?? 255;
    sumG += data[i + 1] ?? 255;
    sumB += data[i + 2] ?? 255;
    sampleCount++;
  };

  for (let x = 0; x < width; x += stepX) {
    samplePixel(x, 0);
    samplePixel(x, height - 1);
  }
  for (let y = 0; y < height; y += stepY) {
    samplePixel(0, y);
    samplePixel(width - 1, y);
  }

  if (sampleCount === 0) {
    return trimCanvasToPngFile(canvas, resolvedName);
  }

  const bgR = sumR / sampleCount;
  const bgG = sumG / sampleCount;
  const bgB = sumB / sampleCount;

  const hardSq = clampedTolerance * clampedTolerance;
  const softLimit = clampedTolerance + FEATHER_RANGE;
  const softSq = softLimit * softLimit;

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const distSq = (pixelIdx: number): number => {
    const i = pixelIdx * 4;
    const dr = (data[i] ?? 0) - bgR;
    const dg = (data[i + 1] ?? 0) - bgG;
    const db = (data[i + 2] ?? 0) - bgB;
    return dr * dr + dg * dg + db * db;
  };

  const enqueueIfBg = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    if ((data[p * 4 + 3] ?? 255) < 16 || distSq(p) <= softSq) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  // Semeia todos os pixels das 4 bordas externas
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++]!;
    const dSq = distSq(p);
    const alphaOffset = p * 4 + 3;

    if (dSq <= hardSq) {
      data[alphaOffset] = 0;
      const x = p % width;
      const y = (p - x) / width;
      if (x > 0) enqueueIfBg(x - 1, y);
      if (x + 1 < width) enqueueIfBg(x + 1, y);
      if (y > 0) enqueueIfBg(x, y - 1);
      if (y + 1 < height) enqueueIfBg(x, y + 1);
    } else if (dSq < softSq) {
      const dist = Math.sqrt(dSq);
      const factor = (dist - clampedTolerance) / FEATHER_RANGE;
      data[alphaOffset] = Math.round((data[alphaOffset] ?? 255) * factor);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return trimCanvasToPngFile(canvas, resolvedName);
}
