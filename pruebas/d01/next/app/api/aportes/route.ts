// Ruta de escritura de prueba: solo comprueba que corre como función del servidor.
export async function POST(req: Request) {
  const cuerpo = await req.json().catch(() => null);
  return Response.json({ ok: false, motivo: 'prueba', recibido: cuerpo !== null }, { status: 501 });
}
