import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Solo comprueba que exista la cookie; la firma se valida en el servidor (tenantActual).
export function proxy(request: NextRequest) {
  const tieneSesion = request.cookies.has("caserito_session");
  const { pathname } = request.nextUrl;

  if (!tieneSesion && pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (tieneSesion && pathname === "/login") {
    return NextResponse.redirect(new URL("/inicio", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/inicio/:path*",
    "/venta/:path*",
    "/inventario/:path*",
    "/alertas/:path*",
    "/reportes/:path*",
    "/mas/:path*",
    "/compras/:path*",
    "/turnos/:path*",
    "/login",
  ],
};
