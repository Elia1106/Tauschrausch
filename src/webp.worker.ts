import makeEncoder from "@jsquash/webp/codec/enc/webp_enc.js";
import wasmUrl from "@jsquash/webp/codec/enc/webp_enc.wasm?url";
import { defaultOptions } from "@jsquash/webp/meta.js";

const encoder = makeEncoder({ locateFile: () => wasmUrl });
self.onmessage = async ({ data: { pixels, quality } }) => {
  try {
    const webp = await encoder;
    const bytes = webp.encode(pixels.data, pixels.width, pixels.height, {
      ...defaultOptions,
      quality: Math.round(quality * 100),
      method: 4,
    });
    self.postMessage(bytes);
  } catch {
    self.postMessage(null);
  }
};
