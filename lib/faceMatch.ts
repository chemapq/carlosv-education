"use client";

// ============================================================
// Cotejo biométrico facial — 100% en el navegador (RGPD).
// Compara el rostro en vivo durante la certificación contra la foto de
// identidad de referencia. Usa @vladmandic/face-api (TF.js): detecta un rostro,
// alinea por landmarks y calcula un descriptor de 128 dimensiones; la distancia
// euclídea entre descriptores decide si es la misma persona.
//
// Los modelos y todo el cálculo se ejecutan en el dispositivo del usuario:
// ningún dato biométrico (imágenes ni descriptores) se envía a ningún servidor.
// El import es dinámico → TF.js solo se descarga si se usa la certificación.
// ============================================================

type FaceApi = typeof import("@vladmandic/face-api");

let faceapi: FaceApi | null = null;
let loaded = false;
let loadingPromise: Promise<void> | null = null;
let optionsCache: unknown = null;

// Umbral de distancia euclídea: por debajo = misma persona.
// 0.6 es el valor de referencia de face-api (equilibra falsos rechazos/aceptaciones).
export const MATCH_THRESHOLD = 0.6;

async function ensureLoaded(): Promise<void> {
  if (loaded) return;
  if (!loadingPromise) {
    loadingPromise = (async () => {
      const api = await import("@vladmandic/face-api");
      const url = "/models";
      await api.nets.tinyFaceDetector.loadFromUri(url);
      await api.nets.faceLandmark68Net.loadFromUri(url);
      await api.nets.faceRecognitionNet.loadFromUri(url);
      optionsCache = new api.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
      faceapi = api;
      loaded = true;
    })();
  }
  return loadingPromise;
}

// Precarga los modelos (para calentar mientras el usuario prepara la cámara).
export function preloadFaceModels(): Promise<void> {
  return ensureLoaded().catch(() => {
    // Reiniciar para permitir reintento en el siguiente uso real.
    loadingPromise = null;
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_load_failed"));
    img.src = src;
  });
}

// Calcula el descriptor facial de una imagen (dataURL). Devuelve null si no se
// detecta ningún rostro. LANZA si los modelos no se pudieron cargar (para que el
// llamador pueda degradar a proctoring por presencia sin cotejo).
export async function describeDataUrl(dataUrl: string): Promise<Float32Array | null> {
  await ensureLoaded();
  if (!faceapi) throw new Error("models_unavailable");
  const img = await loadImage(dataUrl);
  const res = await faceapi
    .detectSingleFace(img, optionsCache as import("@vladmandic/face-api").TinyFaceDetectorOptions)
    .withFaceLandmarks()
    .withFaceDescriptor();
  return res?.descriptor ?? null;
}

// Distancia euclídea entre dos descriptores (0 = idénticos).
export function distance(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

// Distancia → similitud amigable 0–100 (100 = idéntico, ~0 en el umbral).
export function similarityPct(dist: number): number {
  const pct = Math.round((1 - dist / MATCH_THRESHOLD) * 100);
  return Math.max(0, Math.min(100, pct));
}
