"use client";

import Link from "next/link";
import { BandejaEsperas } from "@/components/esperas/BandejaEsperas";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import {
  IconoAlertas,
  IconoInicio,
  IconoInventario,
  IconoMas,
  IconoMenu,
  IconoReportes,
  IconoSalir,
  IconoSumar,
  IconoVenta,
  IconoCompras,
  IconoTurnos,
} from "./Iconos";

export type Seccion = "inicio" | "venta" | "inventario" | "compras" | "turnos" | "alertas" | "reportes" | "mas";

/** En la barra inferior del móvil solo caben estas; el resto va en "Más" */
const EN_BARRA_MOVIL: Seccion[] = ["inicio", "venta", "inventario", "reportes"];

const ITEMS: Record<Seccion, { href: string; etiqueta: string; icono: ReactNode }> = {
  inicio: { href: "/inicio", etiqueta: "Inicio", icono: <IconoInicio /> },
  venta: { href: "/venta", etiqueta: "Venta", icono: <IconoVenta /> },
  inventario: { href: "/inventario", etiqueta: "Inventario", icono: <IconoInventario /> },
  compras: { href: "/compras", etiqueta: "Compras", icono: <IconoCompras /> },
  turnos: { href: "/turnos", etiqueta: "Turnos", icono: <IconoTurnos /> },
  alertas: { href: "/alertas", etiqueta: "Alertas", icono: <IconoAlertas /> },
  reportes: { href: "/reportes", etiqueta: "Reportes", icono: <IconoReportes /> },
  mas: { href: "/mas", etiqueta: "Más", icono: <IconoMas /> },
};

const activa = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

const CLAVE_MENU = "caserito_menu_oculto";
const EVENTO_MENU = "caserito-menu";
const leerOculto = () => {
  try {
    return localStorage.getItem(CLAVE_MENU) === "1";
  } catch {
    return false;
  }
};
const suscribir = (cb: () => void) => {
  window.addEventListener(EVENTO_MENU, cb);
  return () => window.removeEventListener(EVENTO_MENU, cb);
};

export function Shell({
  nombre,
  ruc,
  secciones,
  alertas,
  yape = false,
  children,
}: {
  nombre: string;
  ruc: string;
  /** Secciones del menú lateral (escritorio) */
  secciones: Seccion[];
  /** Cantidad de productos con stock bajo; null si el negocio no usa alertas */
  alertas: number | null;
  /** El negocio cobra Yape con PayHub: se muestra la bandeja de cobros en espera */
  yape?: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  // En escritorio el menú se puede ocultar ("Ocultar menú"); se recuerda en el dispositivo.
  const oculto = useSyncExternalStore(suscribir, leerOculto, () => false);
  const inicial = nombre.trim().charAt(0).toUpperCase() || "C";
  // Barra inferior (móvil): sin Alertas, que vive en la campana de la cabecera.
  const movil: Seccion[] = [...secciones.filter((s) => EN_BARRA_MOVIL.includes(s)), "mas"];

  function alternarMenu() {
    try {
      localStorage.setItem(CLAVE_MENU, oculto ? "0" : "1");
    } catch {}
    window.dispatchEvent(new Event(EVENTO_MENU));
  }

  async function salir() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  // Tablet (md): riel de iconos. Escritorio (lg+): menú completo, u oculto por el usuario.
  const ancho = oculto ? "lg:w-[72px]" : "lg:w-64";
  const margen = oculto ? "lg:pl-[72px]" : "lg:pl-64";
  const etiqueta = oculto ? "hidden" : "hidden lg:inline";

  return (
    <div className={`min-h-dvh bg-wash text-neutral-900 md:pl-[72px] ${margen}`}>
      <aside
        className={`no-print fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col bg-brand-deep text-white md:flex ${ancho}`}
      >
        <div className="flex items-center gap-3 px-4 py-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-lg font-bold text-accent-fg">
            {inicial}
          </span>
          <div className={`min-w-0 ${oculto ? "hidden" : "hidden lg:block"}`}>
            <p className="truncate font-semibold leading-tight">{nombre}</p>
            <p className="text-xs text-white/60">RUC {ruc}</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3 py-2" aria-label="Principal">
          {secciones.map((s) => {
            const it = ITEMS[s];
            const on = activa(path, it.href);
            return (
              <Link
                key={s}
                href={it.href}
                title={it.etiqueta}
                aria-current={on ? "page" : undefined}
                className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  on ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className={`relative ${on ? "text-accent" : ""}`}>
                  {it.icono}
                  {s === "alertas" && alertas ? (
                    <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                      {alertas}
                    </span>
                  ) : null}
                </span>
                <span className={etiqueta}>{it.etiqueta}</span>
                {on && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-accent" />}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-1 p-3">
          <Link
            href="/venta"
            title="Nueva venta"
            className="mb-2 flex items-center justify-center gap-2 rounded-xl bg-accent px-3 py-3 text-sm font-semibold text-accent-fg"
          >
            <IconoSumar width={18} height={18} />
            <span className={etiqueta}>Nueva venta</span>
          </Link>
          <Link
            href="/mas"
            title="Cuenta"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white"
          >
            <IconoMas />
            <span className={etiqueta}>Cuenta</span>
          </Link>
          <button
            onClick={salir}
            title="Salir"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white"
          >
            <IconoSalir />
            <span className={etiqueta}>Salir</span>
          </button>
        </div>
      </aside>

      {/* Barra superior de escritorio */}
      <header className="no-print sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-neutral-200 bg-white px-6 md:flex">
        <button
          onClick={alternarMenu}
          className="hidden items-center gap-2 text-sm text-neutral-600 hover:text-neutral-900 lg:flex"
          aria-pressed={oculto}
        >
          <IconoMenu width={20} height={20} />
          {oculto ? "Mostrar menú" : "Ocultar menú"}
        </button>
        <span className="lg:hidden" />
        <div className="flex items-center gap-3">
          {yape && <BandejaEsperas negocio={{ nombre, ruc }} />}
          {alertas !== null && alertas > 0 && (
            <Link href="/alertas" className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
              ▲ {alertas} con stock bajo
            </Link>
          )}
          <span className="text-sm font-medium">{nombre}</span>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-bold text-brand-fg">{inicial}</span>
        </div>
      </header>

      {/* Cabecera móvil */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between bg-brand px-4 py-3 text-brand-fg md:hidden">
        <span className="font-semibold">{nombre}</span>
        {yape && (
          <span className="ml-auto mr-3">
            <BandejaEsperas negocio={{ nombre, ruc }} />
          </span>
        )}
        {alertas !== null && (
          <Link
            href="/alertas"
            aria-label={`Alertas${alertas ? `: ${alertas} con stock bajo` : ""}`}
            className="relative p-1"
          >
            <IconoAlertas />
            {alertas > 0 && (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                {alertas}
              </span>
            )}
          </Link>
        )}
      </header>

      <div className="pb-24 md:pb-0">{children}</div>

      {/* Barra inferior móvil */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Principal"
      >
        {movil.map((s) => {
          const it = ITEMS[s];
          const on = activa(path, it.href);
          return (
            <Link
              key={s}
              href={it.href}
              aria-current={on ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                on ? "text-brand" : "text-neutral-500"
              }`}
            >
              {s === "venta" ? (
                <span className="-mt-5 grid h-12 w-12 place-items-center rounded-full bg-accent text-accent-fg shadow-lg ring-4 ring-white">
                  {it.icono}
                </span>
              ) : (
                it.icono
              )}
              {it.etiqueta}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
