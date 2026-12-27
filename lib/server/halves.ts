import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { HALF_CUTS, NOTE_MAX, type HalfInfo } from "@/lib/halves";
import { DUO_THEMES } from "@/lib/themes";

/**
 * 폴더 구조: <DATA_DIR>/halves/<id>/meta.json, a/0..3.jpg, b/0..3.jpg
 * b 폴더가 있으면 완성된 것입니다. rename 한 번으로 만들어지므로 두 명이 동시에 올려도 한 명만 성공합니다.
 */
const ROOT = path.join(process.env.DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), ".data"), "halves");
const TTL = 30 * 24 * 60 * 60 * 1000;
const MAX_PHOTO = 1.5 * 1024 * 1024;
const MAX_BODY = MAX_PHOTO * HALF_CUTS + 64 * 1024;
const MAX_ROOMS = Number(process.env.MAX_HALVES) || 5000;
const ID = /^[A-Za-z0-9_-]{16}$/;

type Meta = Omit<HalfInfo, "id" | "expiresAt" | "complete"> & { ownerHash: string };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const dirOf = (id: string) => path.join(ROOT, id);
const exists = (p: string) => stat(p).then(() => true, () => false);

export async function readPhotos(req: Request): Promise<{ photos: Buffer[]; meta: string | null }> {
  // 길이를 알 수 없는 요청은 메모리를 무한정 쓸 수 있어 받지 않습니다.
  const length = Number(req.headers.get("content-length"));
  if (!length) throw new ApiError(411, "length required");
  if (length > MAX_BODY) throw new ApiError(413, "too large");
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "invalid form");
  }
  const files = form.getAll("photos");
  if (files.length !== HALF_CUTS) throw new ApiError(400, "four photos required");
  const photos: Buffer[] = [];
  for (const file of files) {
    if (typeof file === "string" || file.size > MAX_PHOTO) throw new ApiError(400, "invalid photo");
    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.length < 100 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) throw new ApiError(400, "jpeg only");
    photos.push(buf);
  }
  const meta = form.get("meta");
  return { photos, meta: typeof meta === "string" ? meta : null };
}

async function writePhotos(dir: string, photos: Buffer[]) {
  await mkdir(dir, { recursive: true });
  await Promise.all(photos.map((p, i) => writeFile(path.join(dir, `${i}.jpg`), p)));
}

export async function createHalf(photos: Buffer[], rawMeta: string | null) {
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(rawMeta ?? "") as Record<string, unknown>;
  } catch {
    throw new ApiError(400, "invalid meta");
  }
  const theme = DUO_THEMES.find((t) => t.id === input?.themeId);
  const paper = theme?.papers.find((p) => p.id === input.paperId);
  if (!theme || !paper || (input.side !== "left" && input.side !== "right")) throw new ApiError(400, "invalid meta");
  if ((await sweep()) >= MAX_ROOMS) throw new ApiError(503, "storage full");

  const id = randomBytes(12).toString("base64url");
  const ownerKey = randomBytes(24).toString("base64url");
  const meta: Meta = {
    themeId: theme.id,
    paperId: paper.id,
    side: input.side,
    note: typeof input.note === "string" ? input.note.slice(0, NOTE_MAX) : "",
    createdAt: Date.now(),
    ownerHash: sha(ownerKey)
  };
  await writePhotos(path.join(dirOf(id), "a"), photos);
  await writeFile(path.join(dirOf(id), "meta.json"), JSON.stringify(meta));
  return { id, ownerKey };
}

async function readMeta(id: string): Promise<Meta | null> {
  if (!ID.test(id)) return null;
  try {
    const meta = JSON.parse(await readFile(path.join(dirOf(id), "meta.json"), "utf8")) as Meta;
    return meta.createdAt + TTL > Date.now() ? meta : null;
  } catch {
    return null;
  }
}

export async function getHalf(id: string): Promise<HalfInfo | null> {
  const meta = await readMeta(id);
  if (!meta) return null;
  return {
    id, themeId: meta.themeId, paperId: meta.paperId, side: meta.side, note: meta.note,
    createdAt: meta.createdAt, expiresAt: meta.createdAt + TTL,
    complete: await exists(path.join(dirOf(id), "b"))
  };
}

export async function joinHalf(id: string, photos: Buffer[]): Promise<HalfInfo> {
  const half = await getHalf(id);
  if (!half) throw new ApiError(404, "not found");
  if (half.complete) throw new ApiError(409, "already complete");
  const temp = path.join(dirOf(id), `tmp-${randomBytes(6).toString("hex")}`);
  await writePhotos(temp, photos);
  try {
    await rename(temp, path.join(dirOf(id), "b"));
  } catch {
    await rm(temp, { recursive: true, force: true });
    throw new ApiError(409, "already complete");
  }
  return { ...half, complete: true };
}

export async function deleteHalf(id: string, ownerKey: string) {
  const meta = await readMeta(id);
  if (!meta) throw new ApiError(404, "not found");
  if (!timingSafeEqual(Buffer.from(sha(ownerKey)), Buffer.from(meta.ownerHash))) throw new ApiError(403, "forbidden");
  await rm(dirOf(id), { recursive: true, force: true });
}

export async function readPhoto(id: string, name: string): Promise<Buffer | null> {
  const m = /^([ab])([0-3])$/.exec(name);
  if (!m || !(await readMeta(id))) return null;
  return readFile(path.join(dirOf(id), m[1]!, `${m[2]}.jpg`)).catch(() => null);
}

/** 보관 기간이 지난 방을 한 시간에 한 번 정리하고, 남은 방 개수를 돌려줍니다. */
let lastSweep = 0;
async function sweep(): Promise<number> {
  const ids = (await readdir(ROOT).catch(() => [] as string[])).filter((n) => ID.test(n));
  if (Date.now() - lastSweep < 60 * 60 * 1000) return ids.length;
  lastSweep = Date.now();
  let left = ids.length;
  for (const id of ids) {
    const info = await stat(dirOf(id)).catch(() => null);
    if (info && Date.now() - info.mtimeMs > TTL && !(await readMeta(id))) {
      await rm(dirOf(id), { recursive: true, force: true });
      left--;
    }
  }
  return left;
}

const hits = new Map<string, number[]>();
export function rateLimit(req: Request, limit = 20) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const hour = Date.now() - 60 * 60 * 1000;
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => t > hour);
  if (recent.length >= limit) throw new ApiError(429, "too many requests");
  hits.set(ip, [...recent, Date.now()]);
}

export function toResponse(error: unknown): Response {
  if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
  console.error("[halves]", error);
  return Response.json({ error: "server error" }, { status: 500 });
}
