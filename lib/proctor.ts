"use client";

// ============================================================
// Proctoring de la certificación — verificación de identidad con cámara.
// Solo se usa en el examen de CERTIFICACIÓN. Gestiona el stream de webcam,
// captura la foto de identidad inicial y capturas periódicas de presencia.
// Todo ocurre en el navegador del usuario (getUserMedia) y con su permiso.
// ============================================================

import { useCallback, useRef, useState } from "react";

export type ProctorStatus = "idle" | "requesting" | "live" | "denied" | "unsupported";

export function useProctor() {
  const streamRef = useRef<MediaStream | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<ProctorStatus>("idle");

  const start = useCallback(async (): Promise<boolean> => {
    if (streamRef.current) {
      setStatus("live");
      return true;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return false;
    }
    setStatus("requesting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = s;
      // Enlaza al <video> ya montado (si lo hay) — attach() pudo ejecutarse
      // antes de existir el stream y no habría fijado el srcObject.
      const v = videoElRef.current;
      if (v) {
        v.srcObject = s;
        v.muted = true;
        v.play().catch(() => {});
      }
      setStatus("live");
      return true;
    } catch {
      setStatus("denied");
      return false;
    }
  }, []);

  // Conecta el stream a un <video> (autovista). Varios elementos pueden mostrar
  // el mismo stream; el último conectado es del que se capturan los fotogramas.
  const attach = useCallback((el: HTMLVideoElement | null) => {
    videoElRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.muted = true;
      el.play().catch(() => {});
    }
  }, []);

  // Captura un fotograma actual como JPEG reducido (dataURL) para adjuntarlo
  // como evidencia. Devuelve null si aún no hay imagen.
  const capture = useCallback((maxW = 320): string | null => {
    const v = videoElRef.current;
    if (!v || !streamRef.current || !v.videoWidth) return null;
    const scale = Math.min(1, maxW / v.videoWidth);
    const w = Math.round(v.videoWidth * scale);
    const h = Math.round(v.videoHeight * scale);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, w, h);
    try {
      return c.toDataURL("image/jpeg", 0.6);
    } catch {
      return null;
    }
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    videoElRef.current = null;
    setStatus("idle");
  }, []);

  return { status, start, attach, capture, stop };
}
