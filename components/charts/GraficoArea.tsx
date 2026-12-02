"use client";

import { useId, useState } from "react";
import { soles } from "@/lib/format";

export type PuntoSerie = {
  /** Etiqueta corta del eje X */
  etiqueta: string;
  /** Etiqueta completa, para el tooltip y la tabla */
  titulo: string;
  valor: number;
};

const W = 640;
const H = 240;
const M = { l: 52, r: 14, t: 14, b: 30 };

/** Paso "bonito" (1, 2, 2.5, 5 × 10^k) para dividir el máximo en ~4 tramos. */
function pasoBonito(max: number): number {
  const crudo = max / 4;
  const pot = 10 ** Math.floor(Math.log10(crudo));
  for (const f of [1, 2, 2.5, 5, 10]) if (f * pot >= crudo) return f * pot;
  return 10 * pot;
}

const corto = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(+n.toFixed(2)));

/** Serie única de montos en el tiempo: línea de 2 px + área suave, con cruz y tooltip al pasar. */
export function GraficoArea({ datos, nombre }: { datos: PuntoSerie[]; nombre: string }) {
  const [activo, setActivo] = useState<number | null>(null);
  const gradId = useId();

  const max = Math.max(...datos.map((d) => d.valor), 1);
  const paso = pasoBonito(max);
  const tope = paso * Math.ceil(max / paso);
  const ticks = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso);

  const ancho = W - M.l - M.r;
  const alto = H - M.t - M.b;
  const x = (i: number) => M.l + (datos.length === 1 ? ancho / 2 : (i * ancho) / (datos.length - 1));
  const y = (v: number) => M.t + alto - (v / tope) * alto;

  const linea = datos.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.valor).toFixed(1)}`).join(" ");
  const area = `${linea} L${x(datos.length - 1).toFixed(1)} ${M.t + alto} L${x(0).toFixed(1)} ${M.t + alto} Z`;
  const cada = Math.ceil(datos.length / 7);

  function mover(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = datos.length === 1 ? 0 : Math.round(((px - M.l) / ancho) * (datos.length - 1));
    setActivo(Math.min(datos.length - 1, Math.max(0, i)));
  }

  const a = activo !== null ? datos[activo] : null;
  const resumen = `${nombre}: ${datos.map((d) => `${d.titulo} ${soles(d.valor)}`).join(", ")}`;

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full touch-pan-y"
          role="img"
          aria-label={resumen}
          onPointerMove={mover}
          onPointerLeave={() => setActivo(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--brand)" stopOpacity="0.22" />
              <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="#e5e5e5" strokeWidth="1" />
              <text x={M.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#737373">
                {corto(t)}
              </text>
            </g>
          ))}

          {datos.map((d, i) =>
            i % cada === 0 ? (
              <text key={d.titulo} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#737373">
                {d.etiqueta}
              </text>
            ) : null,
          )}

          <path d={area} fill={`url(#${gradId})`} />
          <path d={linea} fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

          {a && activo !== null && (
            <g>
              <line x1={x(activo)} x2={x(activo)} y1={M.t} y2={M.t + alto} stroke="#a3a3a3" strokeWidth="1" strokeDasharray="3 3" />
              <circle cx={x(activo)} cy={y(a.valor)} r="5" fill="var(--brand)" stroke="#fff" strokeWidth="2" />
            </g>
          )}
        </svg>

        {a && activo !== null && (
          <div
            className="pointer-events-none absolute top-1 -translate-x-1/2 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
            style={{ left: `${Math.min(86, Math.max(14, (x(activo) / W) * 100))}%` }}
          >
            <p className="text-neutral-300">{a.titulo}</p>
            <p className="font-semibold tabular-nums">{soles(a.valor)}</p>
          </div>
        )}
      </div>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-neutral-500">Ver tabla</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-neutral-500">
            <tr>
              <th className="py-1 font-medium">Día</th>
              <th className="py-1 text-right font-medium">{nombre}</th>
            </tr>
          </thead>
          <tbody>
            {datos.map((d) => (
              <tr key={d.titulo} className="border-t border-neutral-100">
                <td className="py-1">{d.titulo}</td>
                <td className="py-1 text-right">{soles(d.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
