"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Producto } from "@/lib/catalogo/repo";
import { cantidad as fmtCantidad, soles } from "@/lib/format";
import { claseBotonAccion, claseBotonSecundario } from "@/components/ui/Pagina";

const num = (t: string) => {
  const n = Number.parseFloat(t.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

type Fila = { productoId: string; cantidad: string; rinde: string; presentacion: string; costoTotal: string };
const vacia = (): Fila => ({ productoId: "", cantidad: "1", rinde: "1", presentacion: "", costoTotal: "" });

const campo = "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 outline-none focus:border-brand";

export function FormCompra({ items, hoy }: { items: Producto[]; hoy: string }) {
  const router = useRouter();
  const [fecha, setFecha] = useState(hoy);
  const [proveedor, setProveedor] = useState("");
  const [documento, setDocumento] = useState("");
  const [filas, setFilas] = useState<Fila[]>([vacia()]);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const porId = new Map(items.map((p) => [p.id, p]));

  const cambiar = (i: number, c: Partial<Fila>) => setFilas(filas.map((f, k) => (k === i ? { ...f, ...c } : f)));
  /** Al elegir el ítem se precargan su presentación y rendimiento habituales */
  const elegir = (i: number, id: string) => {
    const p = porId.get(id);
    cambiar(i, { productoId: id, presentacion: p?.compraPresentacion ?? "", rinde: p ? String(p.compraRinde) : "1" });
    if (p && !proveedor) setProveedor(p.proveedor);
  };
  const total = filas.reduce((a, f) => a + num(f.costoTotal), 0);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const validas = filas.filter((f) => f.productoId);
    if (validas.length === 0) return setError("Agrega al menos un producto");
    if (validas.some((f) => !(num(f.cantidad) > 0) || !(num(f.rinde) > 0))) return setError("Revisa las cantidades");
    setError(null);
    setGuardando(true);
    try {
      const res = await fetch("/api/compras", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha,
          proveedor,
          documento,
          items: validas.map((f) => ({
            productoId: f.productoId,
            cantidad: num(f.cantidad),
            rinde: num(f.rinde),
            presentacion: f.presentacion,
            costoTotal: num(f.costoTotal),
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo registrar");
      router.push("/compras");
      router.refresh();
    } catch (err) {
      setError(err instanceof TypeError ? "Sin conexión. Inténtalo de nuevo." : (err as Error).message);
      setGuardando(false);
    }
  }

  const etiqueta = "mb-1 block text-sm font-medium text-neutral-700";

  return (
    <form onSubmit={guardar} className="flex max-w-3xl flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className={etiqueta} htmlFor="fecha">Fecha</label>
          <input id="fecha" type="date" max={hoy} className={campo} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div>
          <label className={etiqueta} htmlFor="proveedor">Proveedor</label>
          <input id="proveedor" className={campo} value={proveedor} onChange={(e) => setProveedor(e.target.value)} maxLength={80} />
        </div>
        <div>
          <label className={etiqueta} htmlFor="documento">Factura / guía (opcional)</label>
          <input id="documento" className={campo} value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={40} />
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        {filas.map((f, i) => {
          const p = porId.get(f.productoId);
          const unidades = num(f.cantidad) * num(f.rinde);
          const u = p?.unidad === "kg" ? "kg" : "unid.";
          return (
            <li key={i} className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex items-center gap-2">
                <select aria-label="Producto o insumo" className={`${campo} flex-1`} value={f.productoId} onChange={(e) => elegir(i, e.target.value)}>
                  <option value="">Elige un producto o insumo…</option>
                  {items.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nombre}
                      {x.tipo === "insumo" ? " (insumo)" : ""}
                    </option>
                  ))}
                </select>
                {filas.length > 1 && (
                  <button type="button" aria-label="Quitar línea" onClick={() => setFilas(filas.filter((_, k) => k !== i))} className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100">
                    ✕
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className={etiqueta}>Cantidad</label>
                  <input inputMode="decimal" className={campo} value={f.cantidad} onChange={(e) => cambiar(i, { cantidad: e.target.value })} />
                </div>
                <div>
                  <label className={etiqueta}>Presentación</label>
                  <input className={campo} value={f.presentacion} onChange={(e) => cambiar(i, { presentacion: e.target.value })} placeholder="cubeta, caja…" maxLength={30} />
                </div>
                <div>
                  <label className={etiqueta}>Rinde ({u})</label>
                  <input inputMode="decimal" className={campo} value={f.rinde} onChange={(e) => cambiar(i, { rinde: e.target.value })} />
                </div>
                <div>
                  <label className={etiqueta}>Costo total (S/)</label>
                  <input inputMode="decimal" className={campo} value={f.costoTotal} onChange={(e) => cambiar(i, { costoTotal: e.target.value })} placeholder="0.00" />
                </div>
              </div>
              {p && unidades > 0 && (
                <p className="text-sm text-neutral-600">
                  Entran <strong>{fmtCantidad(unidades)} {u}</strong> al stock
                  {num(f.costoTotal) > 0 && <> · costo por {u === "kg" ? "kg" : "unidad"}: <strong>{soles(num(f.costoTotal) / unidades)}</strong></>}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <button type="button" onClick={() => setFilas([...filas, vacia()])} className="self-start text-sm font-medium text-brand">
        + Agregar otro producto
      </button>

      <div className="flex items-baseline justify-between border-t border-neutral-200 pt-3">
        <span className="text-lg">Total de la compra</span>
        <span className="text-2xl font-semibold tabular-nums">{soles(total)}</span>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={guardando} className={`${claseBotonAccion} flex-1`}>
          {guardando ? "Guardando…" : "Registrar compra"}
        </button>
        <button type="button" onClick={() => router.back()} className={claseBotonSecundario}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
