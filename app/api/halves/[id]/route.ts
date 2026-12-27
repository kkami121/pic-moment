import { ApiError, deleteHalf, getHalf, toResponse } from "@/lib/server/halves";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const half = await getHalf((await params).id);
    if (!half) throw new ApiError(404, "not found");
    return Response.json(half, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return toResponse(error);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    await deleteHalf((await params).id, req.headers.get("x-owner-key") ?? "");
    return Response.json({ ok: true });
  } catch (error) {
    return toResponse(error);
  }
}
