"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { soles } from "@/lib/format";
import type { VentaEspera } from "@/lib/esperas/repo";
import type { NegocioInfo } from "@/components/venta/FlujoVenta";
import { VoucherStep } from "@/components/steps/VoucherStep";
import { IconoCerrar } from "@/components/ui/Iconos";

type EstadoEspera = "esperando" | "pagado" | "expirado" | "ambiguo" | "confirmada";
type ItemEspera = {
  id: string;
  estado: EstadoEspera;
  monto: number;
  montoACobrar: number;
  /** Segundos que faltaban cuando se cargó */
  segundos: number;
  pagador: string | null;
  conciliadoEn: string | null;
  total: number;
  resumen: string;
};
type Emision = { esperaId: string; venta: VentaEspera };

const EVENTO = "caserito-esperas";
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const hora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Lima" }) : "";

function pitar() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.start();
    o.stop(ctx.currentTime + 0.5);
    navigator.vibrate?.([120, 60, 120]);
  } catch {}
}

async function accion(id: string, cuerpo: { accion: "confirmar" | "cancelar" | "reintentar"; pin?: string }) {
  try {
    const res = await fetch(`/api/esperas/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true as const, data } : { ok: false as const, error: (data.error as string) ?? "No se pudo completar" };
  } catch {
    return { ok: false as const, error: "Sin conexión. Inténtalo de nuevo." };
  }
}

export function BandejaEsperas({ negocio }: { negocio: Omit<NegocioInfo, "qrPagoUrl"> }) {
  const [items, setItems] = useState<ItemEspera[]>([]);
  const [cargadoEn, setCargadoEn] = useState(0);
  const [ahora, setAhora] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [emision, setEmision] = useState<Emision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [pidiendoPin, setPidiendoPin] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const previos = useRef<Map<string, EstadoEspera>>(new Map());
  const iniciado = useRef(false);

  const cargar = useCallback(async () => {
    try {
      const res = await fetch("/api/esperas", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { esperas: ItemEspera[] };
      // Aviso cuando un cobro pasa a "pagado": suena, vibra y se muestra sin interrumpir la venta en curso
      const nuevos = data.esperas.filter((e) => e.estado === "pagado" && previos.current.get(e.id) !== "pagado");
      if (iniciado.current && nuevos.length) {
        pitar();
        setAviso(`Pago recibido: ${soles(nuevos[0].montoACobrar)}${nuevos[0].pagador ? ` de ${nuevos[0].pagador}` : ""}`);
      }
      iniciado.current = true;
      previos.current = new Map(data.esperas.map((e) => [e.id, e.estado]));
      const t = Date.now();
      setItems(data.esperas);
      setCargadoEn(t);
      setAhora(t);
    } catch {}
  }, []);

  // Consulta periódica: rápida si hay cobros pendientes, lenta si no (por si otro dispositivo creó alguno)
  const hayActivos = items.length > 0;
  useEffect(() => {
    const t0 = setTimeout(() => void cargar(), 0);
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void cargar();
    }, hayActivos ? 3000 : 20_000);
    const alEvento = () => void cargar();
    window.addEventListener(EVENTO, alEvento);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
      window.removeEventListener(EVENTO, alEvento);
    };
  }, [cargar, hayActivos]);

  // Reloj para las cuentas regresivas
  useEffect(() => {
    if (!hayActivos) return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hayActivos]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 10_000);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (!abierto) return;
    const alTecla = (e: KeyboardEvent) => e.key === "Escape" && !emision && setAbierto(false);
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  }, [abierto, emision]);

  async function ejecutar(id: string, cuerpo: Parameters<typeof accion>[1]) {
    setOcupado(id);
    setError(null);
    const r = await accion(id, cuerpo);
    setOcupado(null);
    if (!r.ok) {
      setError(r.error);
      void cargar();
      return;
    }
    if (cuerpo.accion === "confirmar") {
      setPidiendoPin(null);
      setPin("");
      setEmision({ esperaId: id, venta: r.data.venta });
    }
    void cargar();
  }

  const pagados = items.filter((e) => e.estado === "pagado" || e.estado === "confirmada").length;
  const restante = (e: ItemEspera) => Math.max(0, e.segundos - Math.floor((ahora - cargadoEn) / 1000));
  const campoPin = "h-11 w-24 rounded-xl border border-neutral-300 bg-white px-3 text-center tracking-widest outline-none focus:border-brand";

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={`Cobros Yape en espera: ${items.length}`}
        className={`relative inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold md:text-sm ${
          pagados ? "animate-pulse border-green-500 bg-green-50 text-green-800" : "border-neutral-300 bg-white text-neutral-700"
        }`}
      >
        <span aria-hidden="true">⏳</span>
        <span className="hidden sm:inline">Cobros en espera</span>
        <span className={`grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold ${items.length ? "bg-neutral-900 text-white" : "bg-neutral-200 text-neutral-600"}`}>
          {items.length}
        </span>
      </button>

      {aviso && !abierto && (
        <div role="status" className="fixed right-4 top-16 z-50 flex max-w-xs items-center gap-3 rounded-2xl bg-green-600 p-3 text-sm font-medium text-white shadow-xl">
          <span className="flex-1">{aviso}</span>
          <button type="button" onClick={() => { setAbierto(true); setAviso(null); }} className="rounded-lg bg-white px-3 py-1.5 font-semibold text-green-800">
            Abrir
          </button>
        </div>
      )}

      {abierto && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => !emision && setAbierto(false)}>
          <aside
            role="dialog"
            aria-label="Cobros Yape en espera"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col gap-3 overflow-y-auto bg-wash p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Cobros en espera</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setAbierto(false)} className="rounded-lg p-2 hover:bg-neutral-200">
                <IconoCerrar width={20} height={20} />
              </button>
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {items.length === 0 && <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">No hay cobros pendientes.</p>}

            <ul className="flex flex-col gap-3">
              {items.map((e) => {
                const seg = restante(e);
                const ajuste = Math.round((e.montoACobrar - e.monto) * 100) / 100;
                const manual = (
                  <button type="button" onClick={() => { setPidiendoPin(e.id); setPin(""); setError(null); }} className="text-sm font-medium text-brand underline">
                    Confirmar a mano
                  </button>
                );
                return (
                  <li key={e.id} className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 shadow-sm ${e.estado === "pagado" ? "border-green-500" : "border-neutral-200"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-neutral-600">{e.resumen}</p>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{soles(e.total)}</span>
                    </div>

                    {e.estado === "esperando" && (
                      <div>
                        <p className="text-xs text-neutral-500">El cliente debe yapear exactamente</p>
                        <p className="text-3xl font-bold tabular-nums">{soles(e.montoACobrar)}</p>
                        {ajuste > 0 && <p className="text-xs text-neutral-500">Incluye {soles(ajuste)} de ajuste · la venta se registra por {soles(e.monto)}</p>}
                        <p className={`mt-1 text-sm font-medium ${seg < 60 ? "text-red-700" : "text-neutral-600"}`}>
                          Esperando el pago… vence en {mmss(seg)}
                        </p>
                      </div>
                    )}
                    {e.estado === "pagado" && (
                      <div>
                        <p className="text-sm font-semibold text-green-700">✓ Pago recibido</p>
                        <p className="text-3xl font-bold tabular-nums">{soles(e.montoACobrar)}</p>
                        <p className="text-sm text-neutral-600">
                          {e.pagador ? `De ${e.pagador} · ` : ""}a las {hora(e.conciliadoEn)}
                        </p>
                        <p className="mt-1 text-xs text-neutral-500">Confirma que es el pago de ESTE cliente antes de emitir.</p>
                      </div>
                    )}
                    {e.estado === "expirado" && (
                      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                        El cobro de {soles(e.montoACobrar)} venció sin pago. Reintenta con un cobro nuevo, o confirma a mano si ya viste el Yape.
                      </p>
                    )}
                    {e.estado === "ambiguo" && (
                      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                        Dos pagos calzan con este cobro ({soles(e.montoACobrar)}). Revisa el celular de la caja y confirma a mano solo si sabes cuál es de este cliente.
                      </p>
                    )}
                    {e.estado === "confirmada" && (
                      <p className="rounded-xl bg-green-50 p-3 text-sm text-green-900">Pago confirmado. Falta emitir el comprobante.</p>
                    )}

                    {pidiendoPin === e.id ? (
                      <form
                        className="flex flex-wrap items-center gap-2"
                        onSubmit={(ev) => {
                          ev.preventDefault();
                          if (/^\d{4}$/.test(pin)) void ejecutar(e.id, { accion: "confirmar", pin });
                        }}
                      >
                        <label className="text-sm text-neutral-700" htmlFor={`pin-${e.id}`}>PIN de acceso</label>
                        <input id={`pin-${e.id}`} type="password" inputMode="numeric" autoComplete="off" maxLength={4} autoFocus value={pin} onChange={(ev) => setPin(ev.target.value.replace(/\D/g, ""))} className={campoPin} />
                        <button type="submit" disabled={pin.length !== 4 || ocupado === e.id} className="h-11 rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white disabled:opacity-40">
                          Confirmar
                        </button>
                        <button type="button" onClick={() => setPidiendoPin(null)} className="text-sm text-neutral-500">Cancelar</button>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {(e.estado === "pagado" || e.estado === "confirmada") && (
                          <button
                            type="button"
                            disabled={ocupado === e.id}
                            onClick={() => void ejecutar(e.id, { accion: "confirmar" })}
                            className="w-full rounded-xl bg-accent p-3 text-base font-semibold text-accent-fg disabled:opacity-40"
                          >
                            {e.estado === "pagado" ? "Confirmar y emitir" : "Emitir comprobante"}
                          </button>
                        )}
                        {(e.estado === "expirado" || e.estado === "ambiguo") && (
                          <button type="button" disabled={ocupado === e.id} onClick={() => void ejecutar(e.id, { accion: "reintentar" })} className="rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                            Reintentar cobro
                          </button>
                        )}
                        {(e.estado === "esperando" || e.estado === "expirado" || e.estado === "ambiguo") && manual}
                        {e.estado !== "pagado" && e.estado !== "confirmada" && (
                          <button type="button" disabled={ocupado === e.id} onClick={() => void ejecutar(e.id, { accion: "cancelar" })} className="text-sm text-neutral-500 underline">
                            Cancelar venta
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      )}

      {emision && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-wash">
          <VoucherStep
            documento={emision.venta.documento}
            receptor={emision.venta.receptor}
            items={emision.venta.items}
            pagos={emision.venta.pagos}
            esperaId={emision.esperaId}
            negocio={{ ...negocio, qrPagoUrl: null }}
            onNuevaVenta={() => {
              setEmision(null);
              void cargar();
            }}
            onAtras={() => {
              setEmision(null);
              void cargar();
            }}
          />
        </div>
      )}
    </>
  );
}
