import { createHalf, rateLimit, readPhotos, toResponse } from "@/lib/server/halves";

export async function POST(req: Request) {
  try {
    rateLimit(req);
    const { photos, meta } = await readPhotos(req);
    return Response.json(await createHalf(photos, meta), { status: 201 });
  } catch (error) {
    return toResponse(error);
  }
}
