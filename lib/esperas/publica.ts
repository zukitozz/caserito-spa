import type { Espera } from "./repo";

/** Lo que ve el navegador de una espera (sin el detalle de la venta) */
export const publicaEspera = (e: Espera) => ({
  id: e.id,
  estado: e.estado,
  creadaEn: e.creadaEn,
  monto: e.monto,
  montoACobrar: e.montoACobrar,
  segundos: Math.max(0, Math.round((Date.parse(e.expiraEn) - Date.now()) / 1000)),
  pagador: e.pagador ?? null,
  conciliadoEn: e.conciliadoEn ?? null,
  total: e.total,
  resumen: e.resumen,
});
