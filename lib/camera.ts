export type CameraRequest = { deviceId?: string; facing?: "user" | "environment" };

export async function getCameraStream({ deviceId, facing = "user" }: CameraRequest = {}): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    // http 주소로 접속하면 브라우저가 카메라 API 자체를 숨깁니다.
    throw new DOMException("camera unavailable", window.isSecureContext ? "NotSupportedError" : "SecurityError");
  }
  const video: MediaTrackConstraints = {
    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: facing } }),
    width: { ideal: 1920 },
    height: { ideal: 1440 }
  };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video });
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotAllowedError") throw error;
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    } catch {
      throw error;
    }
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((track) => track.stop());
}

/** 영상 중앙을 비율에 맞게 잘라 캔버스에 그립니다. */
export function drawVideo(canvas: HTMLCanvasElement, video: HTMLVideoElement, aspect: number, maxHeight: number, mirror: boolean) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return false;
  const sw = Math.min(vw, vh * aspect);
  const sh = sw / aspect;
  const h = Math.round(Math.min(maxHeight, sh));
  const w = Math.round(h * aspect);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? w : 0, 0);
  ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return true;
}

export function toBlob(canvas: HTMLCanvasElement, type = "image/jpeg", quality = 0.93): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), type, quality)
  );
}

export type CameraErrorKey =
  | "cameraNotSupported"
  | "cameraPermissionDenied"
  | "cameraNotFound"
  | "cameraBusy"
  | "cameraOverconstrained"
  | "cameraSecurity"
  | "cameraGeneric";

export function getCameraErrorKey(error: unknown): CameraErrorKey {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") return "cameraPermissionDenied";
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") return "cameraNotFound";
    if (error.name === "NotReadableError" || error.name === "TrackStartError") return "cameraBusy";
    if (error.name === "OverconstrainedError") return "cameraOverconstrained";
    if (error.name === "SecurityError") return "cameraSecurity";
    if (error.name === "NotSupportedError") return "cameraNotSupported";
  }
  return "cameraGeneric";
}
