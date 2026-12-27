import { gradeCanvas } from "@/lib/grade";
import { getLook } from "@/lib/looks";
import { stickerUrl, type Sticker } from "@/lib/stickers";
import type { Layout, Paper, Rect, Theme } from "@/lib/themes";

export type Img = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | ImageBitmap;
/** full: 혼자 찍은 컷 / left+right: 두 사람이 나눠 찍은 컷 */
export type Cut = { full?: Img; left?: Img; right?: Img };
export type ComposeOptions = {
  theme: Theme;
  paper: Paper;
  cuts: Cut[];
  duo?: boolean;
  lookId?: string | null; // 비어 있으면 테마 기본 톤
  text?: string;
  date?: string;
  stickers?: Sticker[];
  scale?: number;
  seed?: number;
};
type Ctx = CanvasRenderingContext2D;

export async function loadImage(src: Blob | string): Promise<HTMLImageElement> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    if (typeof src !== "string") URL.revokeObjectURL(url);
  }
}

export function imgSize(img: Img): [number, number] {
  if (img instanceof HTMLImageElement) return [img.naturalWidth, img.naturalHeight];
  if (img instanceof HTMLVideoElement) return [img.videoWidth, img.videoHeight];
  return [img.width, img.height];
}

export function drawCover(ctx: Ctx, img: Img, x: number, y: number, w: number, h: number) {
  const [iw, ih] = imgSize(img);
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  return [c, ctx];
}

/** 반쪽 사진(3:4)이 4:3 칸에서 차지하는 폭. 0.5를 넘는 만큼 가운데에서 겹쳐 이어집니다. */
export const HALF_WIDTH = 0.5625;

export function drawCut(ctx: Ctx, cut: Cut | undefined, w: number, h: number) {
  ctx.fillStyle = "#8d8a86";
  ctx.fillRect(0, 0, w, h);
  if (!cut) return;
  if (cut.full) return drawCover(ctx, cut.full, 0, 0, w, h);
  const half = w * HALF_WIDTH;
  const both = cut.left && cut.right;
  if (cut.left) drawCover(ctx, cut.left, 0, 0, half, h);
  if (cut.right) {
    const [layer, lctx] = makeCanvas(half, h);
    drawCover(lctx, cut.right, 0, 0, layer.width, layer.height);
    if (both) {
      const overlap = w - 2 * (w - half);
      const fade = lctx.createLinearGradient(0, 0, overlap, 0);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(1, "#000");
      lctx.globalCompositeOperation = "destination-in";
      lctx.fillStyle = fade;
      lctx.fillRect(0, 0, layer.width, layer.height);
    }
    ctx.drawImage(layer, w - half, 0, half, h);
  }
  if (!both) {
    // 아직 비어 있는 반쪽
    ctx.fillStyle = "#c9c7c3";
    ctx.fillRect(cut.left ? w / 2 : 0, 0, w / 2, h);
  }
}

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const fontName = (v: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "sans-serif";
export const FONTS = {
  type: () => fontName("--font-type"),
  hand: () => fontName("--font-hand"),
  bold: () => fontName("--font-bold")
};

async function loadFonts(text: string) {
  const sample = `${text}0123456789.`;
  await Promise.all(
    [`700 40px ${FONTS.bold()}`, `400 40px ${FONTS.type()}`, `400 40px ${FONTS.hand()}`].map((f) =>
      document.fonts.load(f, sample).catch(() => undefined)
    )
  );
}

export async function compose(canvas: HTMLCanvasElement, o: ComposeOptions) {
  const layout = (o.duo && o.theme.duo) || o.theme.solo;
  const text = (o.text || o.theme.defaultText).trim();
  await loadFonts(text);

  const letter = o.theme.text === "letter" && text.length > 0;
  const pad = letter ? 40 : 0;
  const scale = o.scale ?? 1;
  const totalW = letter ? layout.w * 2 + pad * 3 : layout.w;
  const totalH = layout.h + pad * 2;
  canvas.width = Math.round(totalW * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (letter) {
    ctx.fillStyle = "#242321";
    ctx.fillRect(0, 0, totalW, totalH);
    ctx.translate(pad, pad);
  }

  const seed = o.seed ?? 1;
  background(ctx, o.theme, layout, o.paper);
  layout.cells.forEach((cell, i) => {
    const lookId = o.lookId || o.theme.looks[i % o.theme.looks.length]!;
    drawCell(ctx, cell, o.cuts[i], lookId, scale, seed + i * 3);
  });
  await foreground(ctx, o, layout, text, scale, seed);
  if (letter) {
    ctx.translate(layout.w + pad, 0);
    drawLetter(ctx, layout, text, o.date);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const s of o.stickers ?? []) {
    const img = await loadImage(stickerUrl(s.kind));
    const size = s.size * Math.min(canvas.width, canvas.height);
    ctx.save();
    ctx.translate(s.x * canvas.width, s.y * canvas.height);
    ctx.rotate((s.rot * Math.PI) / 180);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}

function graded(cut: Cut | undefined, w: number, h: number, lookId: string, scale: number, seed: number) {
  const [c, cctx] = makeCanvas(w * scale, h * scale);
  drawCut(cctx, cut, c.width, c.height);
  return gradeCanvas(c, getLook(lookId), seed);
}

function drawCell(ctx: Ctx, cell: Rect, cut: Cut | undefined, lookId: string, scale: number, seed: number) {
  ctx.save();
  ctx.translate(cell.x + cell.w / 2, cell.y + cell.h / 2);
  if (cell.rot) ctx.rotate((cell.rot * Math.PI) / 180);
  const x = -cell.w / 2;
  const y = -cell.h / 2;
  if (cell.print) {
    // 즉석 인화지 테두리
    const side = cell.w * 0.062;
    const bottom = cell.h * 0.16;
    ctx.save();
    ctx.shadowColor = "rgba(30,26,22,.28)";
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 3 * scale;
    ctx.fillStyle = "#f3f3f1";
    ctx.fillRect(x - side, y - side, cell.w + side * 2, cell.h + side + bottom);
    ctx.restore();
  }
  ctx.drawImage(graded(cut, cell.w, cell.h, lookId, scale, seed), x, y, cell.w, cell.h);
  if (cell.print) {
    ctx.strokeStyle = "rgba(0,0,0,.18)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, cell.w, cell.h);
  }
  ctx.restore();
}

function background(ctx: Ctx, theme: Theme, l: Layout, paper: Paper) {
  ctx.fillStyle = paper.bg;
  ctx.fillRect(0, 0, l.w, l.h);
  const rand = rng(77);

  if (theme.id === "harlequin") {
    const w = 900;
    const dw = 100;
    const dh = 171.4;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, l.h);
    ctx.clip();
    ctx.fillStyle = paper.alt!;
    for (let r = -1; r * dh < l.h + dh; r++) {
      for (let c = 0; c <= w / dw; c++) {
        const cx = c * dw;
        const cy = r * dh;
        ctx.beginPath();
        ctx.moveTo(cx, cy - dh / 2 + 2);
        ctx.lineTo(cx + dw / 2 - 1.5, cy);
        ctx.lineTo(cx, cy + dh / 2 - 2);
        ctx.lineTo(cx - dw / 2 + 1.5, cy);
        ctx.fill();
      }
    }
    // 오래된 인쇄물처럼 잉크가 닳은 자국
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rand() > 0.35 ? paper.bg : "rgba(120,80,40,.5)";
      ctx.globalAlpha = 0.1 + rand() * 0.35;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * l.h, 0.6 + rand() * 4, 0.5 + rand() * 1.4, rand() * 3, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  if (theme.id === "leak") {
    // 인화지 가장자리로 새어 든 빛
    const edges: [number, number][] = [[0, 1], [l.w, -1]];
    for (const [x, dir] of edges) {
      const g = ctx.createLinearGradient(x, 0, x + dir * 30, 0);
      g.addColorStop(0, paper.bg);
      g.addColorStop(0.5, paper.alt!);
      g.addColorStop(1, "#fff3df");
      ctx.fillStyle = g;
      for (let y = 0; y < l.h; y += 6) {
        ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(y / 210 + (dir > 0 ? 0 : 1.7)));
        ctx.fillRect(Math.min(x, x + dir * 30), y, 30, 7);
      }
    }
    ctx.globalAlpha = 1;
  }

  if (theme.id === "taped") {
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,.35)" : "rgba(90,70,50,.07)";
      ctx.fillRect(rand() * l.w, rand() * l.h, 1 + rand() * 3, 1);
    }
  }
}

function star(ctx: Ctx, cx: number, cy: number, r: number, rot: number, fill: string | CanvasGradient, soft = true) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.46 : r;
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = r * 0.14;
  ctx.strokeStyle = fill;
  ctx.fillStyle = fill;
  if (soft) {
    ctx.shadowColor = "rgba(40,40,40,.3)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
  }
  ctx.fill();
  ctx.stroke();
  ctx.shadowColor = "transparent";
  if (soft) {
    // 천을 오려 붙인 듯한 결
    ctx.clip();
    const rand = rng(Math.round(cx * 7 + cy));
    for (let i = 0; i < r * 5; i++) {
      ctx.strokeStyle = rand() > 0.5 ? "rgba(255,255,255,.28)" : "rgba(30,40,40,.16)";
      ctx.lineWidth = 0.6 + rand() * 1.4;
      const x = (rand() - 0.5) * 2 * r;
      const y = (rand() - 0.5) * 2 * r;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.3) * r * 0.5, y + (rand() - 0.5) * r * 0.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function silver(ctx: Ctx, r: number) {
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, "#8f8d8a");
  g.addColorStop(0.35, "#dcdad6");
  g.addColorStop(0.55, "#a3a09c");
  g.addColorStop(1, "#c9c6c2");
  return g;
}

function tape(ctx: Ctx, x: number, y: number, w: number, h: number, deg: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  for (let i = 0; i <= 6; i++) ctx.lineTo(w / 2 - (i % 2 ? 5 : 0), -h / 2 + (h * i) / 6);
  for (let i = 0; i <= 6; i++) ctx.lineTo(-w / 2 + (i % 2 ? 5 : 0), h / 2 - (h * i) / 6);
  ctx.closePath();
  ctx.fillStyle = "rgba(226,208,176,.68)";
  ctx.shadowColor = "rgba(60,40,20,.2)";
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,.16)";
  for (let i = 0; i < 5; i++) ctx.fillRect(-w / 2 + i * w * 0.23, -h / 2, w * 0.09, h);
  ctx.restore();
}

/** 주어진 폭 안에 들어가도록 글자 크기를 줄입니다. */
function fitText(ctx: Ctx, text: string, x: number, y: number, max: number, size: number, font: string, weight = 400) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${font}`;
    s -= 1;
  } while (ctx.measureText(text).width > max && s > 9);
  ctx.fillText(text, x, y);
}

async function foreground(ctx: Ctx, o: ComposeOptions, l: Layout, text: string, scale: number, seed: number) {
  const { theme, paper, date } = o;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = paper.ink;
  const last = l.cells[l.cells.length - 1]!;

  switch (theme.id) {
    case "oldstrip": {
      // 현상액이 고르지 않게 닿은 컷 경계
      const rand = rng(31);
      ctx.fillStyle = paper.bg;
      for (const c of l.cells) {
        for (const y of [c.y, c.y + c.h]) {
          ctx.beginPath();
          ctx.moveTo(c.x - 4, y - 7);
          for (let x = c.x - 4; x <= c.x + c.w + 4; x += 22) ctx.lineTo(x, y + (y === c.y ? 1 : -1) * rand() * 3.4);
          ctx.lineTo(c.x + c.w + 4, y);
          ctx.lineTo(c.x + c.w + 4, y === c.y ? y - 7 : y + 7);
          ctx.lineTo(c.x - 4, y === c.y ? y - 7 : y + 7);
          ctx.fill();
        }
      }
      break;
    }
    case "noir": {
      for (const c of l.cells) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(c.x, c.y, c.w, c.h);
        ctx.clip();
        ctx.shadowColor = paper.bg;
        ctx.shadowBlur = 10 * scale;
        ctx.strokeStyle = paper.bg;
        ctx.lineWidth = 3;
        ctx.strokeRect(c.x, c.y, c.w, c.h);
        ctx.restore();
      }
      ctx.textAlign = "center";
      fitText(ctx, date ? `${text}  ${date}` : text, l.w / 2, l.h - 21, l.w - 80, 32, FONTS.bold(), 700);
      break;
    }
    case "leak": {
      for (const c of l.cells) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const glow = (x0: number, y0: number, x1: number, y1: number, color: string, a: number) => {
          const g = ctx.createLinearGradient(x0, y0, x1, y1);
          g.addColorStop(0, color);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = a;
          ctx.fillStyle = g;
          ctx.fillRect(c.x - 6, c.y - 6, c.w + 12, c.h + 12);
        };
        glow(0, c.y - 4, 0, c.y + 30, "#ffffff", 0.9);
        glow(0, c.y + c.h + 4, 0, c.y + c.h - 46, "#ffece0", 0.85);
        glow(c.x - 4, 0, c.x + 20, 0, "#e9f3ff", 0.7);
        glow(c.x + c.w + 4, 0, c.x + c.w - 20, 0, "#ffe3c8", 0.7);
        ctx.globalAlpha = 0.95;
        ctx.shadowColor = "#fff6ea";
        ctx.shadowBlur = 14 * scale;
        ctx.fillStyle = "#fffaf2";
        ctx.fillRect(c.x, c.y - 5, c.w, 7);
        ctx.fillRect(c.x + 8, c.y + c.h - 3, c.w - 16, 6);
        ctx.restore();
      }
      ctx.textAlign = "right";
      ctx.fillStyle = paper.ink;
      fitText(ctx, date ? `${text} ${date}` : text, last.x + last.w - 14, last.y + last.h - 40, last.w - 60, 26, FONTS.bold(), 700);
      break;
    }
    case "harlequin": {
      const w = 270;
      const h = 360;
      const x = 450 - w / 2;
      const y = l.h / 2 - h / 2;
      ctx.drawImage(graded(o.cuts[2] ?? o.cuts[0], w, h, o.lookId || theme.looks[0]!, scale, seed + 40), x, y, w, h);
      // 접힌 선
      const g = ctx.createLinearGradient(860, 0, 940, 0);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.5, "rgba(0,0,0,.28)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(860, 0, 80, l.h);
      ctx.fillStyle = paper.ink;
      ctx.textAlign = "right";
      const words = text.split(/\s+/);
      const lines = words.length === 2 ? words : [text];
      lines.forEach((line, i) =>
        fitText(ctx, line, l.w - 26, l.h - 28 - (lines.length - 1 - i) * 42, 400, 44, FONTS.bold(), 700)
      );
      if (date) {
        ctx.font = `400 22px ${FONTS.type()}`;
        ctx.textAlign = "left";
        ctx.fillText(date, 926, l.h - 28);
      }
      break;
    }
    case "grayroom": {
      ctx.textAlign = "left";
      fitText(ctx, text, l.cells[0]!.x - 3, 84, l.cells[0]!.w * 1.35, 84, FONTS.bold(), 700);
      if (date) {
        ctx.textAlign = "right";
        ctx.font = `700 28px ${FONTS.bold()}`;
        ctx.fillText(date, last.x + last.w, 84);
      }
      const side = l.cells[1]!;
      ctx.save();
      ctx.translate(l.w - 10, side.y + side.h);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "left";
      fitText(ctx, text, 0, 0, side.h, 22, FONTS.bold(), 700);
      ctx.restore();
      break;
    }
    case "raw": {
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(255,255,255,.62)";
      fitText(ctx, date ? `${text}  ${date}` : text, last.x + last.w - 16, last.y + last.h - 18, last.w - 40, 24, FONTS.type());
      break;
    }
    case "taped": {
      tape(ctx, 1080, 226, 190, 58, 14);
      tape(ctx, 246, 984, 210, 56, -12);
      tape(ctx, 880, 992, 170, 52, 3);
      ctx.fillStyle = paper.ink;
      ctx.textAlign = "center";
      fitText(ctx, text, l.w / 2, 150, l.w - 200, 62, FONTS.type());
      if (date) {
        ctx.textAlign = "right";
        ctx.font = `400 27px ${FONTS.type()}`;
        ctx.fillText(date, 1126, 1742);
      }
      break;
    }
    case "star": {
      ctx.textAlign = "center";
      fitText(ctx, text, l.w / 2, 66, l.w - 160, 34, FONTS.type());
      ctx.font = `400 25px ${FONTS.type()}`;
      const xs = [254, 676, 1128];
      [532, 988, 1444].forEach((y, r) => xs.forEach((x, c) => ctx.fillText(`(${r * 3 + c + 1})`, x, y)));
      ctx.fillStyle = "#fbf6d8";
      ctx.fillRect(1010, 684, 240, 240);
      const mint = paper.alt!;
      const minis: [number, number, string][] = [[1190, 746, "#b9b1a4"], [1106, 790, "#8fc6d9"], [1164, 832, "#33424a"], [1080, 860, "#bfe0e6"], [1202, 866, "#7fb9cf"]];
      minis.forEach(([x, y, c]) => star(ctx, x, y, 12, 0.1, c, false));
      ([[958, 196, 48, 0.1], [508, 578, 40, 0.15], [866, 528, 19, 0], [990, 1006, 34, 0], [1330, 1052, 25, -0.05]] as const).forEach(
        ([x, y, r, a]) => star(ctx, x, y, r, a, mint)
      );
      ([[282, 158, 42, 0.12], [1004, 762, 36, 0.12], [496, 1452, 40, 0.1]] as const).forEach(([x, y, r, a]) =>
        star(ctx, x, y, r, a, silver(ctx, r))
      );
      star(ctx, 950, 716, 18, 0, "#f0e8d6");
      if (date) {
        ctx.fillStyle = paper.ink;
        ctx.textAlign = "right";
        ctx.fillText(date, 1354, 1500);
      }
      break;
    }
    case "instant": {
      ctx.textAlign = "center";
      fitText(ctx, date ? `${text}  ${date}` : text, l.w / 2, l.h - 26, l.w - 200, 26, FONTS.type());
      break;
    }
  }
}

/** 스트립 뒷면에 세로로 쓰는 손편지 */
function drawLetter(ctx: Ctx, l: Layout, text: string, date?: string) {
  ctx.fillStyle = "#f7f6f3";
  ctx.fillRect(0, 0, l.w, l.h);
  // 붉은 라벨 테이프
  ctx.save();
  ctx.translate(l.w * 0.24, 330);
  ctx.rotate(0.012);
  ctx.beginPath();
  ctx.moveTo(-68, -170);
  for (let i = 0; i <= 8; i++) ctx.lineTo(-68 + i * 17, -170 + (i % 2) * 5);
  ctx.lineTo(68, 158);
  for (let i = 0; i <= 8; i++) ctx.lineTo(68 - i * 17, 160 + i * 2 + (i % 2) * 6);
  ctx.closePath();
  ctx.fillStyle = "#a5382d";
  ctx.fill();
  ctx.fillStyle = "#faf7f2";
  ctx.fillRect(-28, -122, 56, 244);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#a5382d";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 34px ${FONTS.type()}`;
  ctx.fillText("pic moment", 0, 2);
  ctx.restore();

  ctx.save();
  ctx.translate(l.w, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#1d1c1b";
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const size = 74;
  const maxW = l.h - 160;
  ctx.font = `400 ${size}px ${FONTS.hand()}`;
  const lines: string[] = [];
  let line = "";
  for (const token of text.match(/\S+\s*|\n/g) ?? []) {
    if (line && ctx.measureText(line + token).width > maxW) {
      lines.push(line);
      line = "";
    }
    // 띄어쓰기가 없는 긴 문장
    for (const ch of token) {
      if (ctx.measureText(line + ch).width > maxW) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((s, i) => {
    ctx.save();
    ctx.translate(i >= 2 ? 620 : 80, 96 + i * 84);
    ctx.rotate(-0.006 + i * 0.004);
    ctx.fillText(s, 0, 0, i >= 2 ? l.h - 700 : maxW);
    ctx.restore();
  });
  if (date) {
    ctx.textAlign = "right";
    ctx.font = `400 52px ${FONTS.hand()}`;
    ctx.fillText(date, l.h - 70, l.w - 44);
  }
  ctx.restore();
}

/** 인화소에 그대로 맡길 수 있는 4x6인치(300dpi) 한 장. 스트립은 두 장을 나란히 배치합니다. */
export function toPrintSheet(source: HTMLCanvasElement): HTMLCanvasElement {
  const landscape = source.width > source.height;
  const [c, ctx] = makeCanvas(landscape ? 1800 : 1200, landscape ? 1200 : 1800);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  const copies = source.width / source.height < 0.4 ? 2 : 1;
  const slot = c.width / copies;
  const s = Math.min(slot / source.width, c.height / source.height);
  const w = source.width * s;
  const h = source.height * s;
  for (let i = 0; i < copies; i++) ctx.drawImage(source, slot * i + (slot - w) / 2, (c.height - h) / 2, w, h);
  return c;
}

/** 인스타그램 스토리 비율(1080x1920). 홈 화면과 같은 펠트 벽에 자석으로 붙입니다. */
export function toStory(source: HTMLCanvasElement): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(1080, 1920);
  const wall = ctx.createLinearGradient(0, 0, 1080, 1920);
  wall.addColorStop(0, "#4a4643");
  wall.addColorStop(1, "#6d6864");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1080, 1920);
  const rand = rng(5);
  for (let i = 0; i < 60000; i++) {
    ctx.fillStyle = rand() > 0.45 ? "rgba(0,0,0,.13)" : "rgba(255,248,238,.12)";
    ctx.fillRect(rand() * 1080, rand() * 1920, 2, 1.5);
  }
  const s = Math.min(900 / source.width, 1560 / source.height);
  const w = source.width * s;
  const h = source.height * s;
  ctx.translate(540, 960);
  ctx.rotate(-0.022);
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 22;
  ctx.drawImage(source, -w / 2, -h / 2, w, h);
  const y = -h / 2 + 8;
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 10;
  const metal = ctx.createRadialGradient(-9, y - 11, 2, 0, y, 32);
  for (const [at, color] of [[0, "#fff"], [0.2, "#cfcbc6"], [0.5, "#6f6a66"], [0.7, "#b9b4af"], [1, "#45413e"]] as const) metal.addColorStop(at, color);
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.arc(0, y, 30, 0, 7);
  ctx.fill();
  return c;
}
