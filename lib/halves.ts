export type Side = "left" | "right";
export type HalfInfo = {
  id: string;
  themeId: string;
  paperId: string;
  side: Side; // 처음 만든 사람이 찍은 쪽
  note: string;
  createdAt: number;
  expiresAt: number;
  complete: boolean;
};
export const HALF_CUTS = 4;
export const NOTE_MAX = 80;
export const photoUrl = (id: string, who: "a" | "b", i: number) => `/api/halves/${id}/photos/${who}${i}`;

function form(photos: Blob[], meta?: object) {
  const f = new FormData();
  photos.forEach((p) => f.append("photos", p, "cut.jpg"));
  if (meta) f.append("meta", JSON.stringify(meta));
  return f;
}
export class HalfError extends Error {
  constructor(public status: number) {
    super(`half request failed: ${status}`);
  }
}
async function request<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new HalfError(res.status);
  return (await res.json()) as T;
}
export const createHalf = (photos: Blob[], meta: Pick<HalfInfo, "themeId" | "paperId" | "side" | "note">) =>
  request<{ id: string; ownerKey: string }>("/api/halves", { method: "POST", body: form(photos, meta) });
export const joinHalf = (id: string, photos: Blob[]) =>
  request<HalfInfo>(`/api/halves/${id}/join`, { method: "POST", body: form(photos) });
export const fetchHalf = (id: string) => request<HalfInfo>(`/api/halves/${id}`, { cache: "no-store" });
export const removeHalf = (id: string, ownerKey: string) =>
  request<{ ok: true }>(`/api/halves/${id}`, { method: "DELETE", headers: { "x-owner-key": ownerKey } });
