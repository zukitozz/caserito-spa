import type { ReactNode } from "react";

/** Colores fijos de los chips de icono (no se personalizan por negocio). */
const CHIPS = {
  marca: "bg-brand text-brand-fg",
  acento: "bg-accent text-accent-fg",
  ambar: "bg-amber-400 text-amber-950",
  celeste: "bg-sky-400 text-sky-950",
  verde: "bg-green-500 text-white",
  rojo: "bg-red-500 text-white",
} as const;
export type ColorChip = keyof typeof CHIPS;

/** Indicador: cifra grande, etiqueta, detalle opcional y un chip de color con icono. */
export function Tarjeta({
  etiqueta,
  valor,
  detalle,
  icono,
  chip = "marca",
  tono = "neutro",
  extra,
}: {
  etiqueta: string;
  valor: string;
  detalle?: ReactNode;
  icono?: ReactNode;
  chip?: ColorChip;
  tono?: "neutro" | "alerta";
  /** Contenido a la derecha, p. ej. un mini gráfico, en lugar del chip */
  extra?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="min-w-0">
        <p className={`text-2xl font-bold tabular-nums ${tono === "alerta" ? "text-red-700" : "text-neutral-900"}`}>{valor}</p>
        <p className="text-sm text-neutral-500">{etiqueta}</p>
        <p className="mt-2 min-h-4 text-xs text-neutral-500">{detalle}</p>
      </div>
      {extra ??
        (icono ? (
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${CHIPS[chip]}`}>{icono}</span>
        ) : null)}
    </div>
  );
}

/** "▲ 12 % vs ayer" / "▼ 5 % vs ayer". La dirección se indica con símbolo y texto, no solo con color. */
export function Variacion({ actual, anterior, contra }: { actual: number; anterior: number; contra: string }) {
  if (anterior <= 0) return <span>Sin datos {contra}</span>;
  const pct = Math.round(((actual - anterior) / anterior) * 100);
  const sube = pct >= 0;
  return (
    <span className={`font-medium ${sube ? "text-green-700" : "text-red-700"}`}>
      {sube ? "▲" : "▼"} {Math.abs(pct)} % {contra}
    </span>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

/** Barritas de una serie corta dentro de una tarjeta (la cifra va en el texto de la tarjeta). */
export function MiniBarras({ valores }: { valores: number[] }) {
  const max = Math.max(...valores, 1);
  return (
    <div className="flex h-12 items-end gap-1" aria-hidden="true">
      {valores.map((v, i) => (
        <span
          key={i}
          className="w-2 rounded-sm bg-brand"
          style={{ height: `${Math.max(8, (v / max) * 100)}%`, opacity: i === valores.length - 1 ? 1 : 0.55 }}
        />
      ))}
    </div>
  );
}
