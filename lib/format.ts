export const soles = (n: number) =>
  `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const cantidad = (n: number) =>
  n.toLocaleString("es-PE", { maximumFractionDigits: 3 });

export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
