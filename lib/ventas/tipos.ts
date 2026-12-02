export const METODOS_PAGO = ["efectivo", "tarjeta", "yape", "otro"] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];
export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  yape: "Yape / Plin",
  otro: "Otro",
};
