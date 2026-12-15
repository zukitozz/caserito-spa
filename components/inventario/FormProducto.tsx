"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Producto } from "@/lib/catalogo/repo";
import { claseBotonAccion, claseBotonSecundario } from "@/components/ui/Pagina";

const num = (t: string) => {
  const n = Number.parseFloat(t.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

const campo = "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 outline-none focus:border-brand";

type FilaReceta = { insumoId: string; cantidad: string };

export function FormProducto({ producto, categorias, insumos }: { producto?: Producto; categorias: string[]; insumos: Producto[] }) {
  const router = useRouter();
  const [codigo, setCodigo] = useState(producto?.codigo ?? "");
  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const [categoria, setCategoria] = useState(producto?.categoria ?? "");
  const [unidad, setUnidad] = useState<"unid" | "kg">(producto?.unidad ?? "unid");
  const [compra, setCompra] = useState(producto ? String(producto.precioCompra) : "");
  const [venta, setVenta] = useState(producto ? String(producto.precioVenta) : "");
  const [stock, setStock] = useState(producto ? String(producto.stock) : "0");
  const [minimo, setMinimo] = useState(producto ? String(producto.stockMinimo) : "0");
  const [proveedor, setProveedor] = useState(producto?.proveedor ?? "");
  const [activo, setActivo] = useState(producto?.activo ?? true);
  const [tipo, setTipo] = useState<"producto" | "insumo">(producto?.tipo ?? "producto");
  const [receta, setReceta] = useState<FilaReceta[]>(producto?.receta.map((l) => ({ insumoId: l.insumoId, cantidad: String(l.cantidad) })) ?? []);
  const [presentacion, setPresentacion] = useState(producto?.compraPresentacion ?? "");
  const [rinde, setRinde] = useState(producto ? String(producto.compraRinde) : "1");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const precioCompra = compra.trim() === "" ? 0 : num(compra);
    const esInsumo = tipo === "insumo";
    const filasReceta = receta.filter((f) => f.insumoId);
    const lineasReceta = filasReceta.map((f) => ({ insumoId: f.insumoId, cantidad: num(f.cantidad) }));
    const preparado = !esInsumo && lineasReceta.length > 0;
    if (lineasReceta.some((l) => !(l.cantidad > 0))) return setError("Revisa las cantidades de la receta");
    const precioVenta = esInsumo ? 0 : num(venta);
    const compraRinde = rinde.trim() === "" ? 1 : num(rinde);
    if (!(compraRinde > 0)) return setError("Las unidades por presentación deben ser mayores a 0");
    const stockMinimo = minimo.trim() === "" ? 0 : num(minimo);
    const stockActual = stock.trim() === "" ? 0 : num(stock);
    if (!nombre.trim() || !categoria.trim()) return setError("Nombre y categoría son obligatorios");
    if (!esInsumo && !(precioVenta > 0)) return setError("El precio de venta debe ser mayor a 0");
    if ([precioCompra, stockMinimo, stockActual].some((n) => !(n >= 0))) return setError("Revisa los números ingresados");

    setError(null);
    setGuardando(true);
    try {
      const datos = {
        codigo, nombre, categoria, unidad, precioVenta, proveedor, activo, tipo,
        precioCompra: preparado ? 0 : precioCompra,
        stockMinimo: preparado ? 0 : stockMinimo,
        receta: esInsumo ? [] : lineasReceta,
        compraPresentacion: presentacion,
        compraRinde,
      };
      // En edición el stock solo se envía si lo cambiaste a mano: no pisa ventas hechas mientras tanto.
      const stockEnviar = preparado ? 0 : stockActual;
      const cuerpo = !producto ? { ...datos, stock: stockEnviar } : stockEnviar !== producto.stock ? { ...datos, stock: stockEnviar } : datos;
      const res = await fetch(producto ? `/api/productos/${producto.id}` : "/api/productos", {
        method: producto ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar");
      router.push(`/inventario/${producto?.id ?? data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof TypeError ? "Sin conexión. Inténtalo de nuevo." : (err as Error).message);
      setGuardando(false);
    }
  }

  const etiqueta = "mb-1 block text-sm font-medium text-neutral-700";
  const unid = unidad === "kg" ? "kg" : "unid.";
  const esInsumo = tipo === "insumo";
  const insumoPorId = new Map(insumos.map((i) => [i.id, i]));
  const preparado = !esInsumo && receta.some((f) => f.insumoId);
  const costoPreparado = receta.reduce((a, f) => a + (num(f.cantidad) || 0) * (insumoPorId.get(f.insumoId)?.precioCompra ?? 0), 0);
  const cambiarFila = (i: number, cambio: Partial<FilaReceta>) => setReceta(receta.map((f, k) => (k === i ? { ...f, ...cambio } : f)));

  return (
    <form onSubmit={guardar} className="flex max-w-xl flex-col gap-4">
      <fieldset>
        <legend className={etiqueta}>Tipo</legend>
        <div className="flex gap-2">
          {(
            [
              ["producto", "Producto", "Se vende"],
              ["insumo", "Insumo", "Se compra y se consume"],
            ] as const
          ).map(([t, nombreTipo, ayuda]) => (
            <button
              type="button"
              key={t}
              onClick={() => setTipo(t)}
              aria-pressed={tipo === t}
              className={`flex-1 rounded-xl border px-3 py-2.5 text-left ${
                tipo === t ? "border-brand bg-brand-soft text-brand" : "border-neutral-300 bg-white text-neutral-700"
              }`}
            >
              <span className="block text-sm font-medium">{nombreTipo}</span>
              <span className="block text-xs opacity-80">{ayuda}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label className={etiqueta} htmlFor="nombre">Nombre</label>
        <input id="nombre" className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} autoFocus={!producto} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={etiqueta} htmlFor="codigo">Código</label>
          <input id="codigo" className={campo} value={codigo} onChange={(e) => setCodigo(e.target.value)} maxLength={30} />
        </div>
        <div>
          <label className={etiqueta} htmlFor="categoria">Categoría</label>
          <input id="categoria" className={campo} list="categorias" value={categoria} onChange={(e) => setCategoria(e.target.value)} maxLength={40} />
          <datalist id="categorias">
            {categorias.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>

      <fieldset>
        <legend className={etiqueta}>{esInsumo ? "Se mide en" : "Se vende por"}</legend>
        <div className="flex gap-2">
          {(["unid", "kg"] as const).map((u) => (
            <button
              type="button"
              key={u}
              onClick={() => setUnidad(u)}
              aria-pressed={unidad === u}
              className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium ${
                unidad === u ? "border-brand bg-brand-soft text-brand" : "border-neutral-300 bg-white text-neutral-700"
              }`}
            >
              {u === "kg" ? "Peso (kg)" : "Unidad"}
            </button>
          ))}
        </div>
      </fieldset>

      {!esInsumo && (
        <section className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
          <div>
            <h3 className="text-sm font-semibold">Receta (opcional)</h3>
            <p className="text-xs text-neutral-500">
              Si se prepara con insumos (banana split, helado en cono…), indica lo que consume UNA unidad vendida. Al vender se descuentan esos insumos.
            </p>
          </div>
          {receta.map((f, i) => {
            const ins = insumoPorId.get(f.insumoId);
            return (
              <div key={i} className="flex items-center gap-2">
                <select
                  aria-label="Insumo"
                  className={`${campo} min-w-0 flex-1`}
                  value={f.insumoId}
                  onChange={(e) => cambiarFila(i, { insumoId: e.target.value })}
                >
                  <option value="">Elige un insumo…</option>
                  {insumos.map((x) => (
                    <option key={x.id} value={x.id}>{x.nombre}</option>
                  ))}
                </select>
                <input
                  aria-label="Cantidad"
                  inputMode="decimal"
                  className={`${campo} w-20 shrink-0`}
                  value={f.cantidad}
                  onChange={(e) => cambiarFila(i, { cantidad: e.target.value })}
                />
                <span className="w-10 shrink-0 text-xs text-neutral-500">{ins ? (ins.unidad === "kg" ? "kg" : "unid.") : ""}</span>
                <button type="button" aria-label="Quitar insumo" onClick={() => setReceta(receta.filter((_, k) => k !== i))} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100">
                  ✕
                </button>
              </div>
            );
          })}
          {insumos.length === 0 ? (
            <p className="text-xs text-amber-800">Aún no hay insumos. Crea primero los insumos (tipo «Insumo») para armar recetas.</p>
          ) : (
            <button type="button" onClick={() => setReceta([...receta, { insumoId: "", cantidad: "1" }])} className="self-start text-sm font-medium text-brand">
              + Agregar insumo
            </button>
          )}
          {preparado && <p className="text-sm text-neutral-600">Costo según insumos: <strong>S/ {costoPreparado.toFixed(2)}</strong> por unidad. No lleva stock propio.</p>}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        {!preparado && (
          <div>
            <label className={etiqueta} htmlFor="compra">Costo de compra (S/ por {unid})</label>
            <input id="compra" inputMode="decimal" className={campo} value={compra} onChange={(e) => setCompra(e.target.value)} placeholder="0.00" />
          </div>
        )}
        {!esInsumo && (
          <div>
            <label className={etiqueta} htmlFor="venta">Precio de venta (S/ por {unid})</label>
            <input id="venta" inputMode="decimal" className={campo} value={venta} onChange={(e) => setVenta(e.target.value)} placeholder="0.00" />
          </div>
        )}
        {!preparado && (
          <>
            <div>
              <label className={etiqueta} htmlFor="stock">Stock actual ({unid})</label>
              <input id="stock" inputMode="decimal" className={campo} value={stock} onChange={(e) => setStock(e.target.value)} />
            </div>
            <div>
              <label className={etiqueta} htmlFor="minimo">Stock mínimo ({unid})</label>
              <input id="minimo" inputMode="decimal" className={campo} value={minimo} onChange={(e) => setMinimo(e.target.value)} />
            </div>
          </>
        )}
      </div>

      {!preparado && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={etiqueta} htmlFor="presentacion">Se compra en (opcional)</label>
            <input id="presentacion" className={campo} value={presentacion} onChange={(e) => setPresentacion(e.target.value)} placeholder="cubeta, caja, saco…" maxLength={30} />
          </div>
          <div>
            <label className={etiqueta} htmlFor="rinde">Cada una rinde ({unid})</label>
            <input id="rinde" inputMode="decimal" className={campo} value={rinde} onChange={(e) => setRinde(e.target.value)} />
          </div>
        </div>
      )}

      <div>
        <label className={etiqueta} htmlFor="proveedor">Proveedor</label>
        <input id="proveedor" className={campo} value={proveedor} onChange={(e) => setProveedor(e.target.value)} maxLength={80} />
      </div>

      {producto && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="h-5 w-5 accent-[var(--brand)]" />
          Producto activo (los inactivos no aparecen en la venta)
        </label>
      )}

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={guardando} className={`${claseBotonAccion} flex-1`}>
          {guardando ? "Guardando…" : producto ? "Guardar cambios" : "Crear producto"}
        </button>
        <button type="button" onClick={() => router.back()} className={claseBotonSecundario}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
