import { compose, loadImage, type ComposeOptions } from "@/lib/compose";
import type { Shot } from "@/lib/db";

const FPS = 8;

export function motionType(): string | null {
  if (typeof MediaRecorder === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return null;
  return ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
}

/** 셔터 직전 2초를 이어 붙여 컷마다 움직이는 네컷 영상을 만듭니다. */
export async function makeMotion(options: Omit<ComposeOptions, "cuts">, shots: Shot[]): Promise<Blob> {
  const type = motionType();
  if (!type) throw new Error("motion unsupported");
  const count = Math.max(...shots.map((s) => s.frames.length));
  const long = Math.max(options.theme.solo.w, options.theme.solo.h);
  const pages: HTMLCanvasElement[] = [];
  for (let i = 0; i < count; i++) {
    const cuts = await Promise.all(
      shots.map(async (s) => ({ full: await loadImage(s.frames[Math.min(i, s.frames.length - 1)] ?? s.blob) }))
    );
    const page = document.createElement("canvas");
    await compose(page, { ...options, cuts, scale: 1280 / long, seed: i + 1 });
    pages.push(page);
  }

  const stage = document.createElement("canvas");
  // 영상 코덱은 짝수 크기만 받습니다.
  stage.width = pages[0]!.width & ~1;
  stage.height = pages[0]!.height & ~1;
  const ctx = stage.getContext("2d")!;
  ctx.drawImage(pages[0]!, 0, 0);
  const stream = stage.captureStream(FPS * 2);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 7_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("recording failed"));
  });
  recorder.start();
  const cycle = [...pages, ...pages.slice(1, -1).reverse()];
  for (let i = 0; i < cycle.length * 2; i++) {
    ctx.drawImage(cycle[i % cycle.length]!, 0, 0);
    await new Promise((r) => setTimeout(r, 1000 / FPS));
  }
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  return new Blob(chunks, { type: type.split(";")[0] });
}
