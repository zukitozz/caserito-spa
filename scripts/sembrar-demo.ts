/**
 * Carga productos de ejemplo de una licorería en un negocio con el módulo de inventario.
 *   npm run demo:sembrar -- --negocio=demo [--rubro=licoreria|cafeteria] [--reiniciar]
 * Sin --reiniciar no hace nada si el negocio ya tiene productos.
 * Con --reiniciar borra antes productos, ventas, agregados y actividad del negocio
 * (NO toca el perfil, el PIN ni los correlativos).
 */
import { DeleteCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { crearProducto, listarProductos, type DatosProducto } from "../lib/catalogo/repo";
import { claveTenant, db, nombreTabla } from "../lib/db/client";
import { obtenerTenant } from "../lib/tenants/repo";

type Ej = [codigo: string, nombre: string, categoria: string, compra: number, venta: number, minimo: number, stock: number, unidad?: "kg"];

const LICORERIA: Ej[] = [
  ["WHI001", "Johnnie Walker Red Label 750ml", "Whisky", 58, 79.9, 4, 12],
  ["WHI002", "Old Parr 12 años 750ml", "Whisky", 112, 149.9, 3, 6],
  ["WHI003", "Jack Daniel's Old No.7 750ml", "Whisky", 98, 129.9, 3, 2],
  ["PIS001", "Pisco Quebranta Tabernero 750ml", "Pisco y Ron", 32, 45, 5, 14],
  ["PIS002", "Pisco Acholado Portón 750ml", "Pisco y Ron", 78, 105, 3, 8],
  ["RON001", "Ron Cartavio Black 750ml", "Pisco y Ron", 26, 38, 6, 5],
  ["VOD001", "Vodka Absolut 750ml", "Vodka y Gin", 52, 69.9, 4, 9],
  ["GIN001", "Gin Bombay Sapphire 750ml", "Vodka y Gin", 84, 114.9, 3, 7],
  ["CER001", "Cerveza Pilsen Callao 620ml", "Cervezas", 4.2, 6.5, 48, 120],
  ["CER002", "Cerveza Cusqueña Dorada 330ml", "Cervezas", 3.4, 5.5, 36, 96],
  ["CER003", "Cerveza Corona 355ml", "Cervezas", 4.6, 7, 24, 60],
  ["CER004", "Cerveza Cristal 650ml", "Cervezas", 4.3, 6.5, 24, 18],
  ["VIN001", "Vino Tinto Intipalka Malbec 750ml", "Vinos", 24, 36.9, 6, 20],
  ["VIN002", "Vino Santiago Queirolo Borgoña 750ml", "Vinos", 13, 21, 6, 4],
  ["MEZ001", "Gaseosa Coca-Cola 3L", "Mezcladores", 8.5, 12, 8, 24],
  ["MEZ002", "Agua Tónica Schweppes 1.5L", "Mezcladores", 5.2, 8, 6, 10],
  ["HIE001", "Hielo en bolsa (por kg)", "Hielo y piqueos", 0.9, 2.5, 20, 60, "kg"],
  ["PIQ001", "Papas Lay's Clásicas 180g", "Hielo y piqueos", 5.5, 8, 6, 15],
];

const CAFETERIA: Ej[] = [
  ["CAF004", "Chocolate caliente 12oz", "Cafés", 2.4, 8.5, 10, 8],
  ["FRI001", "Frappé de moka 16oz", "Bebidas frías", 4.2, 13, 8, 30],
  ["FRI002", "Limonada frozen 16oz", "Bebidas frías", 2, 8, 8, 30],
  ["PAN001", "Pan ciabatta", "Panadería", 1.2, 3.5, 12, 40],
  ["PAN002", "Croissant de mantequilla", "Panadería", 1.9, 5.5, 12, 9],
  ["PAN003", "Empanada de pollo", "Panadería", 2.2, 6, 10, 24],
  ["PAN004", "Keke de zanahoria (porción)", "Panadería", 2.5, 7, 8, 16],
  ["PAN005", "Pan francés (por kg)", "Panadería", 4.5, 8, 5, 12, "kg"],
  ["BEB001", "Agua sin gas 625ml", "Bebidas envasadas", 1, 2.5, 24, 60],
  ["BEB002", "Gaseosa Inca Kola 500ml", "Bebidas envasadas", 1.9, 3.5, 24, 48],
  ["BEB003", "Jugo de naranja 1L", "Bebidas envasadas", 4.5, 7, 8, 12],
  ["BEB004", "Chicha morada 500ml", "Bebidas envasadas", 2, 3.8, 12, 5],
  ["ABA001", "Café molido peruano 250g", "Abarrotes", 14, 22, 4, 3],
  ["ABA002", "Azúcar rubia (por kg)", "Abarrotes", 3.2, 4.5, 10, 25, "kg"],
  ["SNK001", "Galletas de vainilla (paquete)", "Snacks", 1.1, 1.8, 20, 40],
  ["SNK002", "Papas fritas 180g", "Snacks", 5.5, 8, 6, 15],
  ["SNK003", "Maní salado 100g", "Snacks", 2.2, 3.5, 10, 20],
];

/** Insumo: [código, nombre, presentación de compra, unidades por presentación, costo por presentación, mínimo, stock] (en unidades base) */
type Ins = [codigo: string, nombre: string, presentacion: string, rinde: number, costoPresentacion: number, minimo: number, stock: number];
const INSUMOS_CAFETERIA: Ins[] = [
  ["INS001", "Helado de vainilla (bola)", "cubeta", 40, 36, 20, 80],
  ["INS002", "Helado de chocolate (bola)", "cubeta", 40, 38, 20, 64],
  ["INS003", "Helado de fresa (bola)", "cubeta", 40, 36, 20, 18],
  ["INS004", "Plátano", "mano", 8, 4, 10, 30],
  ["INS005", "Cono de barquillo", "caja", 100, 30, 40, 150],
  ["INS006", "Salsa de chocolate (porción)", "botella", 30, 18, 10, 45],
  ["INS007", "Crema chantilly (porción)", "bote", 25, 17.5, 10, 8],
  ["INS008", "Café molido (porción)", "bolsa 1 kg", 55, 19, 15, 60],
  ["INS009", "Leche (taza)", "caja 1 L", 5, 4.5, 10, 40],
  ["INS010", "Vaso descartable 12oz", "paquete", 50, 12.5, 30, 120],
];

/** Preparado: [código, nombre, categoría, precio, receta [código de insumo, cantidad][]] */
type Prep = [codigo: string, nombre: string, categoria: string, precio: number, receta: [string, number][]];
const PREPARADOS_CAFETERIA: Prep[] = [
  ["HEL001", "Helado en cono (1 bola)", "Helados", 6, [["INS005", 1], ["INS001", 1]]],
  ["HEL002", "Helado en cono doble", "Helados", 9, [["INS005", 1], ["INS001", 1], ["INS002", 1]]],
  ["HEL003", "Banana split", "Helados", 16, [["INS004", 1], ["INS001", 1], ["INS002", 1], ["INS003", 1], ["INS006", 1], ["INS007", 1]]],
  ["CAF001", "Café americano 12oz", "Cafés", 6, [["INS008", 1], ["INS010", 1]]],
  ["CAF002", "Café latte 12oz", "Cafés", 9, [["INS008", 1], ["INS009", 1], ["INS010", 1]]],
  ["CAF003", "Capuchino 12oz", "Cafés", 9.5, [["INS008", 1], ["INS009", 1], ["INS010", 1]]],
];

const RUBROS: Record<string, { items: Ej[]; proveedor: string }> = {
  licoreria: { items: LICORERIA, proveedor: "Distribuidora La Cava" },
  cafeteria: { items: CAFETERIA, proveedor: "Distribuidora Riccos" },
};

const SIN_RECETA = { tipo: "producto" as const, receta: [], compraPresentacion: "", compraRinde: 1 };

/** Borra todo lo que cuelga del negocio salvo perfil, series y límites de login. */
async function reiniciar(negocio: string) {
  let n = 0;
  for (const pre of ["P#", "V#", "D#", "H#", "C#", "S#", "TA"]) {
    let key: Record<string, unknown> | undefined;
    do {
      const r = await db().send(
        new QueryCommand({
          TableName: nombreTabla(),
          KeyConditionExpression: "pk = :pk AND begins_with(sk, :p)",
          ExpressionAttributeValues: { ":pk": claveTenant(negocio), ":p": pre },
          ProjectionExpression: "pk, sk",
          ExclusiveStartKey: key,
        }),
      );
      for (const it of r.Items ?? []) {
        await db().send(new DeleteCommand({ TableName: nombreTabla(), Key: { pk: it.pk, sk: it.sk } }));
        n++;
      }
      key = r.LastEvaluatedKey;
    } while (key);
  }
  console.log(`Reiniciado: ${n} registros borrados`);
}

async function main() {
  const negocio = process.argv.find((a) => a.startsWith("--negocio="))?.slice(10);
  if (!negocio) throw new Error("Falta --negocio=<código>");
  if (!process.env.CASERITO_TABLE) throw new Error("CASERITO_TABLE no configurada");
  const tenant = await obtenerTenant(negocio);
  if (!tenant) throw new Error(`No existe el negocio "${negocio}"`);
  if (!tenant.perfil.modulos.includes("inventario")) throw new Error(`"${negocio}" no tiene el módulo de inventario (usa --plantilla=catalogo)`);

  const rubro = process.argv.find((a) => a.startsWith("--rubro="))?.slice(8) ?? "licoreria";
  const datosRubro = RUBROS[rubro];
  if (!datosRubro) throw new Error(`rubro desconocido: ${Object.keys(RUBROS).join(", ")}`);

  if (process.argv.includes("--reiniciar")) await reiniciar(negocio);
  else if ((await listarProductos(negocio)).length) return console.log("El negocio ya tiene productos; usa --reiniciar para reemplazarlos.");

  for (const [codigo, nombre, categoria, precioCompra, precioVenta, stockMinimo, stock, unidad] of datosRubro.items) {
    const datos: DatosProducto = { codigo, nombre, categoria, unidad: unidad ?? "unid", precioCompra, precioVenta, stockMinimo, proveedor: datosRubro.proveedor, activo: true, ...SIN_RECETA };
    await crearProducto(negocio, datos, stock);
  }

  if (rubro === "cafeteria") {
    const ids = new Map<string, string>();
    const costos = new Map<string, number>();
    for (const [codigo, nombre, presentacion, rinde, costoPres, stockMinimo, stock] of INSUMOS_CAFETERIA) {
      const costo = Math.round((costoPres / rinde) * 10000) / 10000;
      const p = await crearProducto(
        negocio,
        {
          codigo, nombre, categoria: "Insumos", unidad: "unid", precioCompra: costo, precioVenta: 0, stockMinimo,
          proveedor: datosRubro.proveedor, activo: true, tipo: "insumo", receta: [], compraPresentacion: presentacion, compraRinde: rinde,
        },
        stock,
      );
      ids.set(codigo, p.id);
      costos.set(codigo, costo);
    }
    for (const [codigo, nombre, categoria, precioVenta, receta] of PREPARADOS_CAFETERIA) {
      await crearProducto(
        negocio,
        {
          codigo, nombre, categoria, unidad: "unid", precioCompra: 0, precioVenta, stockMinimo: 0, proveedor: "", activo: true,
          tipo: "producto", receta: receta.map(([c, cantidad]) => ({ insumoId: ids.get(c)!, cantidad })), compraPresentacion: "", compraRinde: 1,
        },
        0,
      );
    }
    console.log(`${INSUMOS_CAFETERIA.length} insumos y ${PREPARADOS_CAFETERIA.length} preparados con receta creados`);
  }
  console.log(`${datosRubro.items.length} productos de ${rubro} creados en "${negocio}"`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
