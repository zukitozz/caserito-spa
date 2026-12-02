"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { estiloTema, MARCA_DEFECTO, type Marca } from "@/lib/tema";

const CLAVE_NEGOCIO = "caserito_negocio";
const CLAVE_TEMA = "caserito_tema";

type Guardado = { negocio: string | null; nombre: string | null; marca: Marca };

/** Código de negocio y marca: en el dispositivo (recordado) o solo en esta pestaña (equipo compartido). */
function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave) || sessionStorage.getItem(clave) || null;
  } catch {
    return null;
  }
}
function guardar(clave: string, valor: string, recordar: boolean) {
  try {
    (recordar ? localStorage : sessionStorage).setItem(clave, valor);
    (recordar ? sessionStorage : localStorage).removeItem(clave);
  } catch {}
}
function olvidar() {
  try {
    for (const c of [CLAVE_NEGOCIO, CLAVE_TEMA]) {
      localStorage.removeItem(c);
      sessionStorage.removeItem(c);
    }
  } catch {}
}

// useSyncExternalStore exige una instantánea estable: se serializa y se parsea fuera.
const instantanea = () => `${leer(CLAVE_NEGOCIO) ?? ""}\u0000${leer(CLAVE_TEMA) ?? ""}`;
const suscribir = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

function leerGuardado(snap: string): Guardado {
  const [negocio, tema] = snap.split("\u0000");
  let t: { nombre?: string; marca?: Marca } = {};
  try {
    t = tema ? JSON.parse(tema) : {};
  } catch {}
  return { negocio: negocio || null, nombre: t.nombre ?? null, marca: t.marca ?? MARCA_DEFECTO };
}

export default function LoginPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [recordar, setRecordar] = useState(true);
  // El código de negocio se pide una vez por dispositivo y luego solo se usa el PIN.
  // undefined = usar el guardado; null/valor = elegido en esta pantalla.
  const snap = useSyncExternalStore(suscribir, instantanea, () => "\u0000");
  const guardado = useMemo(() => leerGuardado(snap), [snap]);
  const [elegido, setNegocio] = useState<string | null | undefined>(undefined);
  const negocio = elegido === undefined ? guardado.negocio : elegido;
  const [codigo, setCodigo] = useState("");
  const tema = elegido === undefined ? guardado.marca : MARCA_DEFECTO;

  async function entrar(valor: string) {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ negocio, pin: valor }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        guardar(CLAVE_NEGOCIO, negocio ?? "", recordar);
        guardar(CLAVE_TEMA, JSON.stringify({ nombre: data.nombre, marca: data.marca }), recordar);
        router.replace("/inicio");
        return;
      }
      setError(data.error ?? "No se pudo ingresar");
    } catch {
      setError("Sin conexión con el servidor");
    }
    setPin("");
    setCargando(false);
  }

  function pulsar(d: string) {
    if (cargando || pin.length >= 4) return;
    const nuevo = pin + d;
    setPin(nuevo);
    if (nuevo.length === 4) void entrar(nuevo);
  }

  const fondo = "min-h-dvh bg-gradient-to-b from-brand-deep to-brand";

  if (!negocio) {
    return (
      <div style={estiloTema(tema)} className={fondo}>
        <main className="mx-auto flex min-h-dvh w-full max-w-xs flex-col items-center justify-center gap-4 p-6 text-white">
          <h1 className="text-2xl font-semibold">Caserito</h1>
          <label className="flex w-full flex-col gap-1 text-sm">
            Código de negocio
            <input
              autoCapitalize="none"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toLowerCase().trim())}
              className="rounded-xl border border-white/30 bg-white p-3 text-lg text-neutral-900"
            />
          </label>
          <label className="flex w-full items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={recordar}
              onChange={(e) => setRecordar(e.target.checked)}
              className="h-5 w-5 accent-[var(--accent)]"
            />
            Recordar este dispositivo
          </label>
          <button
            disabled={!/^[a-z0-9-]{2,30}$/.test(codigo)}
            onClick={() => setNegocio(codigo)}
            className="w-full rounded-xl bg-accent p-4 text-lg font-semibold text-accent-fg disabled:opacity-40"
          >
            Continuar
          </button>
        </main>
      </div>
    );
  }

  return (
    <div style={estiloTema(tema)} className={fondo}>
      <main className="mx-auto flex min-h-dvh w-full max-w-xs flex-col items-center justify-center gap-6 p-6 text-white">
        <h1 className="text-2xl font-semibold">{guardado.nombre && elegido === undefined ? guardado.nombre : "Caserito"}</h1>
        <button
          className="-mt-4 text-xs text-white/70 underline"
          onClick={() => {
            olvidar();
            setNegocio(null);
          }}
        >
          {negocio} · cambiar
        </button>
        <div className="flex gap-3" aria-label="PIN">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-4 w-4 rounded-full border-2 border-accent ${i < pin.length ? "bg-accent" : ""}`} />
          ))}
        </div>
        <p className="h-5 text-sm text-amber-200">{error}</p>
        <div className="grid w-full grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button
              key={d}
              onClick={() => pulsar(d)}
              className="rounded-2xl bg-white p-5 text-2xl text-neutral-900 shadow active:bg-brand-soft"
            >
              {d}
            </button>
          ))}
          <span />
          <button onClick={() => pulsar("0")} className="rounded-2xl bg-white p-5 text-2xl text-neutral-900 shadow active:bg-brand-soft">
            0
          </button>
          <button onClick={() => setPin((p) => p.slice(0, -1))} className="rounded-2xl p-5 text-xl text-white/80" aria-label="Borrar">
            ⌫
          </button>
        </div>
      </main>
    </div>
  );
}
