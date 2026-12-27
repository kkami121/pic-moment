import type { LookId } from "@/lib/looks";

export type Rect = { x: number; y: number; w: number; h: number; rot?: number; print?: boolean };
export type Layout = { w: number; h: number; cells: Rect[] };
export type Paper = { id: string; bg: string; ink: string; alt?: string };

export type Theme = {
  id: string;
  name: { ko: string; en: string };
  cuts: number;
  /** 촬영 화면 비율 (가로/세로) */
  aspect: number;
  looks: LookId[]; // 컷 순서대로 반복 적용
  papers: Paper[];
  solo: Layout;
  duo?: Layout; // 반쪽 네컷: 칸은 항상 4:3, 한 사람이 3:4
  text: "caption" | "title" | "letter";
  defaultText: string;
};

const grid = (cols: number, rows: number, x: number, y: number, w: number, h: number, gx: number, gy = gx): Rect[] =>
  Array.from({ length: cols * rows }, (_, i) => ({
    x: x + (i % cols) * (w + gx), y: y + Math.floor(i / cols) * (h + gy), w, h
  }));

const BLACK: Paper = { id: "black", bg: "#0a0908", ink: "#ffffff" };
const WHITE: Paper = { id: "white", bg: "#fbfbf9", ink: "#171614" };

export const THEMES: Theme[] = [
  {
    id: "oldstrip", name: { ko: "올드 스트립", en: "Old Strip" }, cuts: 4, aspect: 4 / 5, looks: ["sepia"],
    papers: [{ id: "black", bg: "#1b1714", ink: "#171614" }, { id: "white", bg: "#f4f1ea", ink: "#171614" }],
    solo: { w: 440, h: 2164, cells: grid(1, 4, 10, 14, 420, 525, 0, 12) },
    duo: { w: 600, h: 1800, cells: grid(1, 4, 12, 16, 576, 432, 0, 13) },
    text: "letter", defaultText: ""
  },
  {
    id: "noir", name: { ko: "누아르 9컷", en: "Noir Nine" }, cuts: 9, aspect: 2 / 3, looks: ["silver"],
    papers: [BLACK, WHITE],
    solo: { w: 1200, h: 1830, cells: grid(3, 3, 14, 14, 384, 576, 10) },
    text: "caption", defaultText: "pic moment"
  },
  {
    id: "leak", name: { ko: "라이트 리크", en: "Light Leak" }, cuts: 4, aspect: 4 / 3, looks: ["flash"],
    papers: [{ id: "black", bg: "#1a110d", ink: "#30383c", alt: "#e58a3c" }, { id: "blue", bg: "#0d1420", ink: "#30383c", alt: "#5fa8e6" }],
    solo: { w: 600, h: 1800, cells: grid(1, 4, 24, 26, 552, 414, 0, 28) },
    duo: { w: 600, h: 1800, cells: grid(1, 4, 24, 26, 552, 414, 0, 28) },
    text: "caption", defaultText: "pic moment"
  },
  {
    id: "harlequin", name: { ko: "할리퀸", en: "Harlequin" }, cuts: 4, aspect: 3 / 4, looks: ["silver"],
    papers: [
      { id: "coral", bg: "#f2e2b4", ink: "#ffffff", alt: "#d9776a" },
      { id: "mono", bg: "#ece9e2", ink: "#ffffff", alt: "#23201e" },
      { id: "sky", bg: "#f4f0dd", ink: "#ffffff", alt: "#86b9cc" }
    ],
    solo: { w: 1800, h: 1200, cells: grid(2, 2, 900, 0, 450, 600, 0) },
    text: "title", defaultText: "PIC MOMENT"
  },
  {
    id: "grayroom", name: { ko: "그레이룸", en: "Grayroom" }, cuts: 4, aspect: 2 / 3, looks: ["soft"],
    papers: [{ id: "black", bg: "#000000", ink: "#ffffff" }, WHITE, { id: "red", bg: "#9d2f27", ink: "#ffffff" }],
    solo: { w: 1200, h: 1800, cells: grid(2, 2, 22, 108, 545, 815, 48, 40) },
    duo: { w: 1200, h: 1050, cells: grid(2, 2, 22, 112, 552, 414, 40, 40) },
    text: "title", defaultText: "PIC MOMENT"
  },
  {
    id: "raw", name: { ko: "로우 필름", en: "Raw Film" }, cuts: 4, aspect: 7 / 8, looks: ["amber"],
    papers: [BLACK, WHITE],
    solo: { w: 510, h: 2084, cells: grid(1, 4, 28, 10, 442, 505, 0, 7) },
    duo: { w: 600, h: 1720, cells: grid(1, 4, 26, 12, 540, 405, 0, 8) },
    text: "caption", defaultText: "pic moment"
  },
  {
    id: "taped", name: { ko: "테이프", en: "Taped" }, cuts: 4, aspect: 7 / 9, looks: ["cream"],
    papers: [{ id: "paper", bg: "#efebe3", ink: "#1b1917" }, { id: "gray", bg: "#d9dad8", ink: "#1b1917" }, { id: "pink", bg: "#efdcd8", ink: "#1b1917" }],
    solo: {
      w: 1200, h: 1800, cells: [
        { x: 74, y: 232, w: 504, h: 684, rot: 0.3 },
        { x: 634, y: 252, w: 476, h: 620, rot: 0.9, print: true },
        { x: 96, y: 1002, w: 476, h: 620, rot: -0.8, print: true },
        { x: 624, y: 1000, w: 504, h: 684, rot: 0.2 }
      ]
    },
    text: "title", defaultText: "Pic moment"
  },
  {
    id: "star", name: { ko: "별 일기", en: "Star Diary" }, cuts: 8, aspect: 4 / 3, looks: ["milk"],
    papers: [{ id: "white", bg: "#fdfdfc", ink: "#33312f", alt: "#7fc4a9" }, { id: "sky", bg: "#dcebf0", ink: "#33312f", alt: "#e2b74f" }],
    solo: {
      w: 1444, h: 1540, cells: [
        { x: 134, y: 228, w: 240, h: 240 }, { x: 450, y: 140, w: 452, h: 328 }, { x: 902, y: 140, w: 452, h: 328 },
        { x: 90, y: 596, w: 452, h: 328 }, { x: 542, y: 596, w: 452, h: 328 },
        { x: 134, y: 1052, w: 240, h: 240 }, { x: 450, y: 1052, w: 452, h: 328 }, { x: 902, y: 1052, w: 452, h: 328 }
      ]
    },
    text: "title", defaultText: "you + me + today = pic moment"
  },
  {
    id: "instant", name: { ko: "인스턴트 9컷", en: "Instant Nine" }, cuts: 9, aspect: 6 / 7, looks: ["milk", "soft"],
    papers: [WHITE, { id: "gray", bg: "#c9cac8", ink: "#171614" }, { id: "black", bg: "#151413", ink: "#f5f5f3" }],
    solo: {
      w: 1400, h: 1860, cells: grid(3, 3, 66, 96, 378, 441, 70, 122).map((c, i) => ({
        ...c, print: true, rot: [0.8, 0.2, -0.9, -0.2, 0, 0.7, -0.7, 0.4, -0.5][i]
      }))
    },
    text: "caption", defaultText: "pic moment"
  }
];

export const DUO_THEMES = THEMES.filter((t) => t.duo);
export function getTheme(id: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]!;
}
/** 실제 부스처럼 필요한 컷보다 넉넉히 찍고 고릅니다. */
export const shotsToTake = (cuts: number) => (cuts === 4 ? 6 : cuts + 1);
export const localName = (n: { ko: string; en: string }, locale: string) => (locale === "ko" ? n.ko : n.en);
