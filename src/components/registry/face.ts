// The ID card shows the face only, whatever photo the member uploaded. The face
// is found on the member's own device; the photo is not sent anywhere.

export type Crop = { x: number; y: number; w: number; h: number };

type FaceApi = {
  nets: { tinyFaceDetector: { loadFromUri(uri: string): Promise<void> } };
  TinyFaceDetectorOptions: new (o: { inputSize: number; scoreThreshold: number }) => unknown;
  detectAllFaces(input: HTMLCanvasElement, options: unknown): Promise<{ score: number; box: { x: number; y: number; width: number; height: number } }[]>;
};

let ready: Promise<FaceApi> | null = null;
function load() {
  ready ??= (async () => {
    // @ts-expect-error the built file ships without its own types
    const api = (await import("@vladmandic/face-api/dist/face-api.esm.js")) as FaceApi;
    await api.nets.tinyFaceDetector.loadFromUri("/models/face");
    return api;
  })();
  ready.catch(() => (ready = null));
  return ready;
}

/** The part of the photo holding the face, in the shape asked for, or null when none is found. */
export async function faceCrop(img: ImageBitmap, ratio: number): Promise<Crop | null> {
  const api = await load();
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  // A small face in a full-length photo needs the larger search size.
  for (const inputSize of [416, 800]) {
    const found = await api.detectAllFaces(canvas, new api.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.4 }));
    if (!found.length) continue;
    const { box } = found.reduce((a, b) => (b.box.width * b.box.height > a.box.width * a.box.height ? b : a));
    // Head with a little room for hair or a hat above and the neck below.
    let h = (box.height * 1.85) / k, w = h * ratio;
    const fit = Math.min(1, img.width / w, img.height / h);
    w *= fit; h *= fit;
    const cx = (box.x + box.width / 2) / k, cy = (box.y + box.height * 0.38) / k;
    return { x: Math.max(0, Math.min(img.width - w, cx - w / 2)), y: Math.max(0, Math.min(img.height - h, cy - h / 2)), w, h };
  }
  return null;
}

/** The face from a photo as a picture address, or null when none is found. */
export async function faceOnly(url: string): Promise<string | null> {
  const img = await createImageBitmap(await (await fetch(url)).blob());
  const crop = await faceCrop(img, 1);
  if (!crop) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 240;
  canvas.getContext("2d")!.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, 240, 240);
  return canvas.toDataURL("image/jpeg", 0.9);
}

/** An uploaded photo, cut to the shape of the card's photo with the face in the middle. */
export async function fitPhoto(file: Blob): Promise<{ base64: string; found: boolean }> {
  const img = await createImageBitmap(file);
  const face = await faceCrop(img, 4 / 5).catch(() => null);
  // No face found: the middle of the picture, a little towards the top.
  const w = Math.min(img.width, img.height * 0.8), h = w / 0.8;
  const c = face ?? { x: (img.width - w) / 2, y: (img.height - h) * 0.3, w, h };
  const canvas = document.createElement("canvas");
  canvas.width = 800; canvas.height = 1000;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, 800, 1000);
  g.drawImage(img, c.x, c.y, c.w, c.h, 0, 0, 800, 1000);
  return { base64: canvas.toDataURL("image/jpeg", 0.9).split(",")[1], found: !!face };
}
