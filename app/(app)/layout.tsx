import type { Viewport } from "next";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos, stockBajo } from "@/lib/catalogo/repo";
import { payhubActivo } from "@/lib/payhub/client";
import { estiloTema } from "@/lib/tema";
import { Shell, type Seccion } from "@/components/ui/Shell";

export async function generateViewport(): Promise<Viewport> {
  const t = await tenantRequerido();
  return { themeColor: t.marca.marca, width: "device-width", initialScale: 1 };
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const tenant = await tenantRequerido();
  const m = tenant.perfil.modulos;

  const secciones: Seccion[] = [
    ...(m.includes("resumen") ? (["inicio"] as const) : []),
    "venta",
    ...(m.includes("inventario") ? (["inventario"] as const) : []),
    ...(m.includes("compras") ? (["compras"] as const) : []),
    ...(m.includes("turnos") ? (["turnos"] as const) : []),
    ...(m.includes("alertas") ? (["alertas"] as const) : []),
    ...(m.includes("reportes") ? (["reportes"] as const) : []),
  ];

  const alertas = m.includes("alertas") ? (await listarProductos(tenant.id)).filter(stockBajo).length : null;

  return (
    <div style={estiloTema(tenant.marca)}>
      <Shell nombre={tenant.nombre} ruc={tenant.ruc} secciones={secciones} alertas={alertas} yape={payhubActivo()}>
        {children}
      </Shell>
    </div>
  );
}
