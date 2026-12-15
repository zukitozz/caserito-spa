import { notFound, redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { obtenerTurno } from "@/lib/turnos/repo";
import { Pagina } from "@/components/ui/Pagina";
import { BotonImprimir } from "@/components/turnos/FormTurno";
import { ResumenTurno } from "@/components/turnos/ResumenTurno";

export default async function TurnoPage({ params }: { params: Promise<{ id: string }> }) {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("turnos")) redirect("/venta");

  const id = decodeURIComponent((await params).id);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}#[0-9a-f]{6}$/.test(id)) notFound();
  const turno = await obtenerTurno(tenant.id, id);
  if (!turno) notFound();
  const catalogo = tenant.perfil.modulos.includes("inventario") ? await listarProductos(tenant.id) : [];

  return (
    <Pagina
      titulo="Reporte de turno"
      volver="/turnos"
      subtitulo={`${tenant.nombre} · ${turno.responsable} · ${turno.abiertoEn.replace("T", " ").slice(0, 16)}${turno.cerradoEn ? ` a ${turno.cerradoEn.slice(11, 16)}` : " (abierto)"}`}
      acciones={<BotonImprimir />}
    >
      <ResumenTurno turno={turno} catalogo={catalogo} />
    </Pagina>
  );
}
