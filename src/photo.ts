// Originals stay on the device. The private photos bucket only accepts WebP.
export const photoTypes =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";
export const photoHint = "JPG, JPEG, PNG, WebP oder HEIC · bis 25 MB pro Bild";
const maxInput = 25_000_000;
const maxOutput = 2_000_000;
const maxSide = 2560;

export type PhotoProgress = {
  phase: string;
  percent: number;
  preview?: string;
};
export type Progress = (state: PhotoProgress) => void;

async function format(file: File) {
  if (file.size > maxInput) throw Error("Dieses Foto ist grösser als 25 MB.");
  if (!file.size) throw Error("Die Bilddatei ist leer.");
  // Phone pickers can return an empty or incorrect MIME type.
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  if (header.startsWith("\xff\xd8\xff")) return "jpeg";
  if (header.startsWith("\x89PNG\r\n\x1a\n")) return "png";
  if (header.startsWith("RIFF") && header.slice(8, 12) === "WEBP")
    return "webp";
  if (
    header.slice(4, 8) === "ftyp" &&
    /^(hei[cxs]|hevc|hevx|mif1|msf1)$/.test(header.slice(8, 12))
  )
    return "heic";
  throw Error("Bitte wähle ein Foto im Format JPG, JPEG, PNG, WebP oder HEIC.");
}

// PNG and WebP decoders disagree about EXIF orientation. Extract it once
// and strip that chunk before drawing, so even mirrored photos are unambiguous.
async function orientation(file: File, kind: string) {
  if (kind !== "png" && kind !== "webp") return { source: file, turn: 1 };
  const webp = kind === "webp";
  const head = new Uint8Array(await file.slice(0, 21).arrayBuffer());
  if (
    webp &&
    (String.fromCharCode(...head.slice(12, 16)) !== "VP8X" || !(head[20] & 8))
  )
    return { source: file, turn: 1 }; // VP8X EXIF flag
  const bytes = new DataView(await file.arrayBuffer());
  let offset = webp ? 12 : 8;
  while (offset + 8 <= bytes.byteLength) {
    const size = bytes.getUint32(offset + (webp ? 4 : 0), webp);
    const next = offset + 8 + size + (webp ? size % 2 : 4);
    if (next > bytes.byteLength) break;
    const tag = bytes.getUint32(offset + (webp ? 0 : 4));
    if (tag === (webp ? 0x45584946 : 0x65584966)) {
      // EXIF / eXIf
      let base = offset + 8;
      if (size > 6 && bytes.getUint32(base) === 0x45786966) base += 6;
      const end = offset + 8 + size;
      if (base + 8 > end) break;
      const le = bytes.getUint16(base) === 0x4949;
      if (bytes.getUint16(base + 2, le) !== 42) break;
      const dir = base + bytes.getUint32(base + 4, le);
      if (dir + 2 > end) break;
      const count = bytes.getUint16(dir, le);
      for (let i = 0; i < count; i++) {
        const at = dir + 2 + i * 12;
        if (at + 12 > end) break;
        if (
          bytes.getUint16(at, le) !== 0x0112 ||
          bytes.getUint16(at + 2, le) !== 3
        )
          continue;
        const turn = bytes.getUint16(at + 8, le);
        if (turn < 2 || turn > 8) break;
        if (webp) {
          bytes.setUint32(4, bytes.byteLength - 8 - (next - offset), true);
          bytes.setUint8(20, bytes.getUint8(20) & ~8);
        }
        const source = new Blob(
          [new Uint8Array(bytes.buffer, 0, offset), file.slice(next)],
          { type: "image/" + kind },
        );
        return { source, turn };
      }
      break;
    }
    offset = next;
  }
  return { source: file, turn: 1 };
}

async function decode(file: Blob, kind: string) {
  // The browser applies EXIF orientation when decoding. libheif applies HEIF
  // container transforms itself, so never rotate the resulting pixels again.
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } catch {
      if (kind === "heic") {
        const { heicTo } = await import("heic-to/csp");
        return await heicTo({ blob: file, type: "bitmap" });
      }
      throw Error("Bild nicht lesbar");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function resized(
  source: ImageBitmap | HTMLImageElement | HTMLCanvasElement,
  limit: number,
  turn = 1,
) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, limit / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * scale)),
    h = Math.max(1, Math.round(source.height * scale));
  canvas.width = turn >= 5 ? h : w;
  canvas.height = turn >= 5 ? w : h;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Kein Bildspeicher");
  context.imageSmoothingQuality = "high";
  const transforms: Record<
    number,
    [number, number, number, number, number, number]
  > = {
    2: [-1, 0, 0, 1, w, 0],
    3: [-1, 0, 0, -1, w, h],
    4: [1, 0, 0, -1, 0, h],
    5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, h, 0],
    7: [0, -1, -1, 0, h, w],
    8: [0, -1, 1, 0, 0, w],
  };
  if (turn !== 1) context.setTransform(...transforms[turn]);
  context.drawImage(source, 0, 0, w, h);
  return canvas;
}

// Some browsers decode WebP but return PNG from toBlob("image/webp").
// Load the encoder only there, and keep the UI responsive during compression.
function encodeInWorker(
  worker: Worker,
  canvas: HTMLCanvasElement,
  quality: number,
) {
  return new Promise<Blob>((resolve, reject) => {
    const pixels = canvas
      .getContext("2d")
      ?.getImageData(0, 0, canvas.width, canvas.height);
    if (!pixels) return reject();
    worker.onmessage = ({ data }) =>
      data ? resolve(new Blob([data], { type: "image/webp" })) : reject();
    worker.onerror = worker.onmessageerror = () => reject();
    worker.postMessage({ pixels, quality }, [pixels.data.buffer]);
  });
}

export async function preparePhoto(file: File, progress: Progress) {
  progress({ phase: "Foto prüfen", percent: 2 });
  const kind = await format(file);
  progress({
    phase: kind === "heic" ? "HEIC-Foto öffnen" : "Foto öffnen",
    percent: 7,
  });
  let canvas: HTMLCanvasElement | undefined;
  let worker: Worker | undefined;
  try {
    const { source, turn } = await orientation(file, kind);
    const image = await decode(source, kind);
    try {
      // Only pixels are copied. No EXIF, GPS, or XMP from the original survives.
      canvas = resized(image, maxSide, turn);
    } finally {
      if ("close" in image) image.close();
      else image.removeAttribute("src");
    }
    const thumb = resized(canvas, 420);
    const preview = thumb.toDataURL("image/webp", 0.82);
    thumb.width = thumb.height = 1;
    const native = preview.startsWith("data:image/webp;");
    if (!native)
      worker = new Worker(new URL("./webp.worker.ts", import.meta.url), {
        type: "module",
      });
    for (let step = 0; step < 7; step++) {
      progress({ phase: "Foto optimieren", percent: 24 + step * 5, preview });
      const quality = [0.89, 0.82, 0.75][step] ?? 0.78;
      const current: HTMLCanvasElement = canvas;
      const blob = worker
        ? await encodeInWorker(worker, current, quality)
        : await new Promise<Blob | null>((resolve) =>
            current.toBlob(resolve, "image/webp", quality),
          );
      if (!blob?.size || blob.type !== "image/webp") throw Error("WebP fehlt");
      if (blob.size <= maxOutput) return { blob, preview };
      // Reduce resolution only after trying different qualities. Textured images
      // and transparent PNGs can exceed the budget even at lower qualities.
      if (step >= 2) {
        const ratio = Math.min(0.88, 0.94 * Math.sqrt(maxOutput / blob.size));
        canvas = resized(
          current,
          Math.max(current.width, current.height) * ratio,
        );
        current.width = current.height = 1;
      }
    }
  } catch {
    throw Error(
      "Das Foto konnte nicht verarbeitet werden. Bitte prüfe die Datei oder wähle ein anderes Foto.",
    );
  } finally {
    worker?.terminate();
    if (canvas) canvas.width = canvas.height = 1;
  }
  throw Error(
    "Das Foto konnte nicht auf 2 MB verkleinert werden. Bitte wähle ein anderes Foto.",
  );
}

// The full-size editor preview is read only for the selected cover.
export function photoDataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Foto konnte nicht gelesen werden."));
    reader.readAsDataURL(blob);
  });
}
