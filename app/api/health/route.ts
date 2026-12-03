export async function GET() {
  return Response.json({
    ok: true,
    name: "Pipr",
    version: "0.1.0",
    time: Date.now(),
  });
}
