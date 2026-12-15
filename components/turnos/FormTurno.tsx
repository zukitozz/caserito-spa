"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { claseBotonAccion } from "@/components/ui/Pagina";

const num = (t: string) => {
  const n = Number.parseFloat(t.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const campo = "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 outline-none focus:border-brand";
const etiqueta = "mb-1 block text-sm font-medium text-neutral-700";

async function enviar(url: string, cuerpo: unknown): Promise<{ ok: boolean; data: { error?: string } }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: { error: "Sin conexión. Inténtalo de nuevo." } };
  }
}

export function AbrirTurno() {
  const router = useRouter();
  const [responsable, setResponsable] = useState("");
  const [inicial, setInicial] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function abrir(e: React.FormEvent) {
    e.preventDefault();
    const efectivoInicial = num(inicial);
    if (!responsable.trim()) return setError("Indica quién abre el turno");
    if (!(efectivoInicial >= 0)) return setError("Revisa el efectivo inicial");
    setError(null);
    setCargando(true);
    const r = await enviar("/api/turnos", { responsable, efectivoInicial });
    if (!r.ok) {
      setError(r.data.error ?? "No se pudo abrir el turno");
      setCargando(false);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={abrir} className="flex max-w-md flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold">Abrir turno</h2>
        <p className="text-sm text-neutral-500">Sin un turno abierto no se pueden registrar ventas.</p>
      </div>
      <div>
        <label htmlFor="resp" className={etiqueta}>Responsable</label>
        <input id="resp" className={campo} value={responsable} onChange={(e) => setResponsable(e.target.value)} maxLength={60} autoFocus />
      </div>
      <div>
        <label htmlFor="ini" className={etiqueta}>Efectivo inicial en caja (S/)</label>
        <input id="ini" inputMode="decimal" className={campo} value={inicial} onChange={(e) => setInicial(e.target.value)} />
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={cargando} className={claseBotonAccion}>
        {cargando ? "Abriendo…" : "Abrir turno"}
      </button>
    </form>
  );
}

export function CerrarTurno({ esperado }: { esperado: number }) {
  const router = useRouter();
  const [contado, setContado] = useState("");
  const [obs, setObs] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const efectivoContado = num(contado);
  const dif = Math.round((efectivoContado - esperado) * 100) / 100;

  async function cerrar(e: React.FormEvent) {
    e.preventDefault();
    if (!(efectivoContado >= 0)) return setError("Ingresa el efectivo contado en caja");
    if (!window.confirm("¿Cerrar el turno? Ya no se podrán registrar más ventas en él.")) return;
    setError(null);
    setCargando(true);
    const r = await enviar("/api/turnos/cerrar", { efectivoContado, observaciones: obs });
    if (!r.ok) {
      setError(r.data.error ?? "No se pudo cerrar el turno");
      setCargando(false);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={cerrar} className="flex max-w-md flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold">Cerrar turno</h2>
        <p className="text-sm text-neutral-500">Cuenta el efectivo de la caja e ingrésalo para cuadrar.</p>
      </div>
      <div>
        <label htmlFor="cont" className={etiqueta}>Efectivo contado (S/)</label>
        <input id="cont" inputMode="decimal" className={campo} value={contado} onChange={(e) => setContado(e.target.value)} placeholder="0.00" />
        {Number.isFinite(efectivoContado) && contado !== "" && (
          <p className={`mt-1 text-sm font-medium ${dif === 0 ? "text-green-700" : dif < 0 ? "text-red-700" : "text-amber-800"}`}>
            {dif === 0 ? "✓ Caja cuadrada" : dif < 0 ? `▼ Faltan S/ ${(-dif).toFixed(2)}` : `▲ Sobran S/ ${dif.toFixed(2)}`}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="obs" className={etiqueta}>Observaciones (opcional)</label>
        <textarea id="obs" className={campo} rows={2} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={300} />
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={cargando} className={claseBotonAccion}>
        {cargando ? "Cerrando…" : "Cerrar turno"}
      </button>
    </form>
  );
}

export function BotonImprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="no-print rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-neutral-50">
      Imprimir reporte
    </button>
  );
}
