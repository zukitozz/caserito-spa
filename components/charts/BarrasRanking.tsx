import { soles } from "@/lib/format";

/** Partes de un total, de mayor a menor, con barras horizontales de un solo tono. */
export function BarrasRanking({
  filas,
  vacio,
  formato = soles,
  porcentaje = true,
}: {
  filas: { nombre: string; valor: number }[];
  vacio: string;
  /** Cómo se escribe cada valor (por defecto soles; para unidades, pasar otro) */
  formato?: (n: number) => string;
  porcentaje?: boolean;
}) {
  const total = filas.reduce((a, f) => a + f.valor, 0);
  const max = Math.max(...filas.map((f) => f.valor), 0);
  if (!filas.length || max <= 0) return <p className="py-4 text-sm text-neutral-500">{vacio}</p>;

  return (
    <ul className="flex flex-col gap-3">
      {filas.map((f) => (
        <li key={f.nombre}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{f.nombre}</span>
            <span className="shrink-0 tabular-nums text-neutral-600">
              {formato(f.valor)}
              {porcentaje && <span className="text-neutral-400"> · {Math.round((f.valor / total) * 100)}%</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-neutral-100">
            <div className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(2, (f.valor / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
