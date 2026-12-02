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

export function FormProducto({ producto, categorias }: { producto?: Producto; categorias: string[] }) {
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
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const precioCompra = compra.trim() === "" ? 0 : num(compra);
    const precioVenta = num(venta);
    const stockMinimo = minimo.trim() === "" ? 0 : num(minimo);
    const stockActual = stock.trim() === "" ? 0 : num(stock);
    if (!nombre.trim() || !categoria.trim()) return setError("Nombre y categoría son obligatorios");
    if (!(precioVenta > 0)) return setError("El precio de venta debe ser mayor a 0");
    if ([precioCompra, stockMinimo, stockActual].some((n) => !(n >= 0))) return setError("Revisa los números ingresados");

    setError(null);
    setGuardando(true);
    try {
      const datos = { codigo, nombre, categoria, unidad, precioCompra, precioVenta, stockMinimo, proveedor, activo };
      // En edición el stock solo se envía si lo cambiaste a mano: no pisa ventas hechas mientras tanto.
      const cuerpo = !producto ? { ...datos, stock: stockActual } : stockActual !== producto.stock ? { ...datos, stock: stockActual } : datos;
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

  return (
    <form onSubmit={guardar} className="flex max-w-xl flex-col gap-4">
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
        <legend className={etiqueta}>Se vende por</legend>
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

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={etiqueta} htmlFor="compra">Precio de compra (S/)</label>
          <input id="compra" inputMode="decimal" className={campo} value={compra} onChange={(e) => setCompra(e.target.value)} placeholder="0.00" />
        </div>
        <div>
          <label className={etiqueta} htmlFor="venta">Precio de venta (S/ por {unid})</label>
          <input id="venta" inputMode="decimal" className={campo} value={venta} onChange={(e) => setVenta(e.target.value)} placeholder="0.00" />
        </div>
        <div>
          <label className={etiqueta} htmlFor="stock">Stock actual ({unid})</label>
          <input id="stock" inputMode="decimal" className={campo} value={stock} onChange={(e) => setStock(e.target.value)} />
        </div>
        <div>
          <label className={etiqueta} htmlFor="minimo">Stock mínimo ({unid})</label>
          <input id="minimo" inputMode="decimal" className={campo} value={minimo} onChange={(e) => setMinimo(e.target.value)} />
        </div>
      </div>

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
