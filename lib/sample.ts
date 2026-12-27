/** 테마 미리보기에 쓰는 가상 모델(AI 생성, public/models)과 봉제 인형 스티커 */
import { loadImage } from "@/lib/compose";

type Ctx = CanvasRenderingContext2D;
type Pose = {
  tilt?: number;
  eyes?: "open" | "wink" | "closed" | "side";
  paw?: "none" | "cheek" | "up" | "both" | "cover";
};

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function plush(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot: number, light: string, dark: string, seed = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createRadialGradient(-rx * 0.15, -ry * 0.35, 0, 0, 0, Math.max(rx, ry) * 1.08);
  g.addColorStop(0, light);
  g.addColorStop(0.55, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, 7);
  ctx.fill();
  // 털 결
  const rand = rng(seed * 97 + Math.round(rx));
  ctx.lineWidth = 1.3;
  const n = Math.min(2600, (rx * ry) / 11);
  for (let i = 0; i < n; i++) {
    const a = rand() * 6.283;
    const d = Math.sqrt(rand()) * 1.015;
    const px = Math.cos(a) * d * rx;
    const py = Math.sin(a) * d * ry;
    ctx.strokeStyle = d > 0.97 ? dark : rand() > 0.5 ? "rgba(255,255,255,.2)" : "rgba(60,40,25,.13)";
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(a) * 6 + (rand() - 0.5) * 5, py + Math.sin(a) * 6 + (rand() - 0.5) * 5);
    ctx.stroke();
  }
  ctx.restore();
}

function doll(ctx: Ctx, kind: "bunny" | "bear", x: number, y: number, u: number, p: Pose, flip: number) {
  const [light, dark] = kind === "bunny" ? ["#f4ece2", "#b7a597"] : ["#a87850", "#5b3a22"];
  const cloth = kind === "bunny" ? ["#a83a30", "#5f1915"] : ["#3c4c60", "#182230"];
  ctx.save();
  ctx.translate(x, y);
  plush(ctx, 0, u * 1.62, u * 0.86, u * 1.02, 0, cloth[0]!, cloth[1]!, 3);
  ctx.save();
  ctx.rotate((p.tilt ?? 0) * flip * 1.6);
  if (kind === "bunny") {
    for (const s of [-1, 1]) {
      const bend = s * flip > 0 ? 0.5 : 0.1;
      plush(ctx, s * u * 0.36 + s * bend * u * 0.18, -u * 1.02, u * 0.2, u * 0.62, s * (0.12 + bend * 0.5), light, dark, 5 + s);
      plush(ctx, s * u * 0.36 + s * bend * u * 0.18, -u * 0.98, u * 0.1, u * 0.44, s * (0.12 + bend * 0.5), "#e2b3a6", "#c08d80", 8);
    }
  } else {
    for (const s of [-1, 1]) {
      plush(ctx, s * u * 0.56, -u * 0.52, u * 0.27, u * 0.27, 0, light, dark, 6 + s);
      plush(ctx, s * u * 0.56, -u * 0.5, u * 0.14, u * 0.14, 0, "#d3aa82", "#a87850", 7);
    }
  }
  plush(ctx, 0, 0, u * 0.8, u * 0.7, 0, light, dark, 11);
  plush(ctx, 0, u * 0.24, u * 0.34, u * 0.25, 0, kind === "bunny" ? "#fffaf3" : "#dcb890", kind === "bunny" ? "#d9c9bb" : "#a87850", 13);
  ctx.fillStyle = "rgba(214,110,100,.3)";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * u * 0.47, u * 0.2, u * 0.13, u * 0.08, 0, 0, 7);
    ctx.fill();
  }
  // 눈
  ctx.strokeStyle = "#17110d";
  ctx.lineCap = "round";
  ctx.lineWidth = u * 0.045;
  for (const s of [-1, 1]) {
    const ex = s * u * 0.29;
    const closed = p.eyes === "closed" || (p.eyes === "wink" && s * flip > 0);
    ctx.beginPath();
    if (closed) {
      ctx.arc(ex, u * 0.03, u * 0.1, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#17110d";
      ctx.ellipse(ex, -u * 0.02, u * 0.082, u * 0.1, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#fff";
      const look = p.eyes === "side" ? 0.045 * flip : 0;
      ctx.beginPath();
      ctx.arc(ex + u * (0.025 + look), -u * 0.055, u * 0.028, 0, 7);
      ctx.fill();
    }
  }
  ctx.fillStyle = kind === "bunny" ? "#c4736a" : "#21150e";
  ctx.beginPath();
  ctx.ellipse(0, u * 0.14, u * 0.075, u * 0.052, 0, 0, 7);
  ctx.fill();
  ctx.lineWidth = u * 0.022;
  ctx.beginPath();
  ctx.arc(-u * 0.055, u * 0.215, u * 0.06, 0.2, 2.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(u * 0.055, u * 0.215, u * 0.06, 0.45, 2.95);
  ctx.stroke();
  ctx.restore();
  // 앞발
  const paw = (px: number, py: number, r: number) => {
    plush(ctx, px * u, (py + 0.36) * u, u * 0.18, u * 0.42, r, cloth[0]!, cloth[1]!, 15);
    plush(ctx, px * u + Math.sin(r) * u * 0.2, py * u, u * 0.21, u * 0.23, r, light, dark, 17);
  };
  if (p.paw === "cheek") paw(0.62 * flip, 0.5, -0.3 * flip);
  if (p.paw === "up") paw(-0.92 * flip, 0.2, -0.25 * flip);
  if (p.paw === "both") { paw(-0.6, 0.55, 0.3); paw(0.6, 0.55, -0.3); }
  if (p.paw === "cover") { paw(-0.24, 0.42, 0.25); paw(0.24, 0.42, -0.25); }
  ctx.restore();
}

function blank(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** 흰 테두리를 두른 스티커 */
function dieCut(art: HTMLCanvasElement): HTMLCanvasElement {
  const [white, wctx] = blank(art.width, art.height);
  for (let a = 0; a < 6.28; a += 0.2) wctx.drawImage(art, Math.cos(a) * 9, Math.sin(a) * 9);
  wctx.globalCompositeOperation = "source-in";
  wctx.fillStyle = "#fff";
  wctx.fillRect(0, 0, white.width, white.height);
  const [out, ctx] = blank(art.width, art.height);
  ctx.shadowColor = "rgba(20,16,12,.4)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(white, 0, 0);
  ctx.shadowColor = "transparent";
  ctx.drawImage(art, 0, 0);
  return out;
}

export function drawSticker(kind: string): HTMLCanvasElement {
  const [c, ctx] = blank(300, 300);
  if (kind === "bunny" || kind === "bear") {
    // 털 결이 뭉치지 않도록 크게 그린 뒤 줄입니다.
    const [big, bctx] = blank(1050, 1050);
    doll(bctx, kind, 525, kind === "bunny" ? 440 : 350, 215, { tilt: 0.08, eyes: kind === "bunny" ? "wink" : "closed", paw: "both" }, 1);
    ctx.drawImage(big, 0, 0, 300, 300);
    return dieCut(c);
  }
  const color = { heart: "#b03a30", star: "#74bfa2", moon: "#e6bd57", diamond: "#d9776a" }[kind] ?? "#888";
  ctx.translate(150, 150);
  const path = new Path2D();
  if (kind === "heart") {
    path.moveTo(0, 98);
    path.bezierCurveTo(-150, 0, -92, -118, 0, -48);
    path.bezierCurveTo(92, -118, 150, 0, 0, 98);
  } else if (kind === "star") {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      path.lineTo(Math.cos(a) * (i % 2 ? 54 : 112), Math.sin(a) * (i % 2 ? 54 : 112));
    }
  } else if (kind === "moon") {
    path.arc(0, 0, 104, 0.9, 5.0);
    path.quadraticCurveTo(-52, 6, 65, 81);
  } else {
    path.moveTo(0, -120);
    path.lineTo(70, 0);
    path.lineTo(0, 120);
    path.lineTo(-70, 0);
  }
  path.closePath();
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  const rand = rng(41);
  for (let i = 0; i < 1500; i++) {
    ctx.strokeStyle = rand() > 0.5 ? "rgba(255,255,255,.2)" : "rgba(40,20,10,.14)";
    const x = (rand() - 0.5) * 250;
    const y = (rand() - 0.5) * 250;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 16, y + (rand() - 0.5) * 16);
    ctx.stroke();
  }
  ctx.restore();
  // 바느질 자국
  ctx.scale(0.84, 0.84);
  ctx.setLineDash([13, 9]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.stroke(path);
  return dieCut(c);
}

type Sheet = "curtain" | "studio" | "halves";
const GRID: Record<Sheet, [number, number]> = { curtain: [3, 3], studio: [3, 3], halves: [4, 2] };

/** 테마마다 쓸 포즈 (시트에서 왼쪽 위부터 센 번호) */
export const CASTING: Record<string, { sheet: Sheet; poses: number[] }> = {
  oldstrip: { sheet: "curtain", poses: [0, 2, 5, 7] },
  noir: { sheet: "curtain", poses: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  leak: { sheet: "studio", poses: [0, 4, 6, 8] },
  harlequin: { sheet: "curtain", poses: [6, 4, 1, 5] },
  grayroom: { sheet: "studio", poses: [2, 0, 8, 4] },
  raw: { sheet: "halves", poses: [0, 5, 2, 7] },
  taped: { sheet: "halves", poses: [1, 4, 3, 6] },
  star: { sheet: "halves", poses: [0, 1, 5, 2, 6, 4, 3, 7] },
  instant: { sheet: "studio", poses: [0, 1, 2, 3, 4, 5, 6, 7, 8] }
};

/** 시트에서 한 포즈를 잘라 냅니다. 가로로 긴 칸은 머리가 잘리지 않게 위쪽을 살립니다. */
export async function cutModel(sheet: Sheet, index: number, aspect: number): Promise<HTMLCanvasElement> {
  const img = await loadImage(`/models/${sheet}.jpg`);
  const [cols, rows] = GRID[sheet];
  const inset = 3;
  const cw = img.naturalWidth / cols - inset * 2;
  const ch = img.naturalHeight / rows - inset * 2;
  const w = Math.min(cw, ch * aspect);
  const h = w / aspect;
  const x = (index % cols) * (cw + inset * 2) + inset + (cw - w) / 2;
  const y = Math.floor(index / cols) * (ch + inset * 2) + inset + Math.min(ch * 0.08, ch - h);
  const [c, ctx] = blank(Math.round(w * 2), Math.round(h * 2));
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

/** 홈 화면 부스 안에 앉은 두 사람 */
export async function drawSeat(side: "left" | "right"): Promise<HTMLCanvasElement> {
  const img = await loadImage("/models/booth.jpg");
  const [c, ctx] = blank(560, 900);
  ctx.drawImage(img, side === "left" ? 0 : 706, 60, 560, 900, 0, 0, 560, 900);
  return c;
}
