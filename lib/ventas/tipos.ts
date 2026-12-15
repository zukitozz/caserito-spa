export const METODOS_PAGO = ["efectivo", "tarjeta", "yape", "otro"] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];
export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  yape: "Yape / Plin",
  otro: "Otro",
};

/** Parte de una venta pagada con un método (la venta puede combinar varios) */
export type PagoVenta = { metodo: MetodoPago; monto: number };

/** "Efectivo S/ 10.00 + Yape / Plin S/ 5.50"; solo el nombre si es un único método */
export function describirPagos(pagos: PagoVenta[] | undefined, conMontos = true): string {
  if (!pagos?.length) return "";
  if (pagos.length === 1) return ETIQUETA_METODO[pagos[0].metodo];
  return pagos
    .map((p) => (conMontos ? `${ETIQUETA_METODO[p.metodo]} S/ ${p.monto.toFixed(2)}` : ETIQUETA_METODO[p.metodo]))
    .join(" + ");
}

/** Estado del selector de pago en la pantalla de venta */
export type EstadoPago = {
  combinado: boolean;
  metodo: MetodoPago;
  partes: { metodo: MetodoPago; monto: string }[];
};
export const PAGO_INICIAL: EstadoPago = { combinado: false, metodo: "efectivo", partes: [] };

const aNumero = (t: string) => {
  const n = Number.parseFloat(t.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

/** Partes con monto, sumando las que repiten método */
export function pagosDe(e: EstadoPago, total: number): PagoVenta[] {
  if (!e.combinado) return [{ metodo: e.metodo, monto: total }];
  const por = new Map<MetodoPago, number>();
  for (const p of e.partes) {
    const m = Math.round(aNumero(p.monto) * 100) / 100;
    if (m > 0) por.set(p.metodo, Math.round(((por.get(p.metodo) ?? 0) + m) * 100) / 100);
  }
  return [...por].map(([metodo, monto]) => ({ metodo, monto }));
}

/** Lo que falta (positivo) o sobra (negativo) por asignar en un pago combinado */
export const restantePago = (e: EstadoPago, total: number) =>
  Math.round((total - pagosDe(e, total).reduce((a, p) => a + p.monto, 0)) * 100) / 100;

