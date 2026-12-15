import { redirect } from "next/navigation";
import { tenantRequerido } from "@/lib/auth/session";
import { listarProductos } from "@/lib/catalogo/repo";
import { hoyLima, sumarDias } from "@/lib/fechas";
import { listarTurnos, turnoActivo } from "@/lib/turnos/repo";
import { Pagina } from "@/components/ui/Pagina";
import { Seccion } from "@/components/ui/Tarjeta";
import { AbrirTurno, CerrarTurno } from "@/components/turnos/FormTurno";
import { ResumenTurno } from "@/components/turnos/ResumenTurno";
import { TablaTurnos } from "@/components/turnos/TablaTurnos";

export default async function TurnosPage() {
  const tenant = await tenantRequerido();
  if (!tenant.perfil.modulos.includes("turnos")) redirect("/venta");

  const hoy = hoyLima();
  const [activo, historial, catalogo] = await Promise.all([
    turnoActivo(tenant.id),
    listarTurnos(tenant.id, sumarDias(hoy, -29), hoy),
    tenant.perfil.modulos.includes("inventario") ? listarProductos(tenant.id) : Promise.resolve([]),
  ]);

  return (
    <Pagina
      titulo="Turnos"
      subtitulo={activo ? `Abierto por ${activo.responsable} desde las ${activo.abiertoEn.slice(11, 16)}` : "No hay un turno abierto"}
    >
      {activo ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start">
          <ResumenTurno turno={activo} catalogo={catalogo} />
          <CerrarTurno esperado={activo.efectivoEsperado} />
        </div>
      ) : (
        <AbrirTurno />
      )}

      <Seccion titulo="Historial (últimos 30 días)">
        <TablaTurnos turnos={historial.filter((t) => t.id !== activo?.id)} />
      </Seccion>
    </Pagina>
  );
}
