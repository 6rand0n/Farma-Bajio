const admin = db.getSiblingDB("admin");
const ventas = db.getSiblingDB("farmabajio").ventas;
const catalogo = db.getSiblingDB("config").collections;
const namespace = "farmabajio.ventas";
const clave = { folio: "hashed" };

const shards = admin.runCommand({ listShards: 1 }).shards;
if (shards.length !== 2) throw new Error("Registra los dos shards con el script 4.1 antes de cargar ventas.");

const metadata = catalogo.findOne({ _id: namespace });
if (!metadata || metadata.unsplittable) {
  admin.runCommand({ shardCollection: namespace, key: clave });
}

const claveActual = catalogo.findOne({ _id: namespace })?.key;
if (claveActual?.folio !== "hashed" || Object.keys(claveActual).length !== 1) {
  throw new Error("farmabajio.ventas debe usar folio con hash como clave de fragmentación.");
}

const sucursales = ["Aguascalientes", "Zacatecas", "Jalisco"];
const total = 50000;
const tamanoLote = 1000;

for (let inicio = 0; inicio < total; inicio += tamanoLote) {
  const operaciones = Array.from({ length: tamanoLote }, (_, posicion) => {
    const i = inicio + posicion;
    const folio = `V${String(i + 1).padStart(5, "0")}`;
    const centavos = 3500 + (i * 137) % 158000;
    const venta = {
      _id: folio,
      folio,
      sucursal: sucursales[i % sucursales.length],
      fecha: new Date(Date.UTC(2026, 0, 7 + Math.floor(i / 300), 15 + Math.floor(i % 300 / 30), i % 60)),
      cliente: `C${String((i % 7000) + 1).padStart(4, "0")}`,
      total: NumberDecimal((centavos / 100).toFixed(2)),
    };
    return { replaceOne: { filter: { _id: folio, folio }, replacement: venta, upsert: true } };
  });
  ventas.bulkWrite(operaciones, { ordered: false });
}

const [distribucion] = admin.aggregate([
  { $shardedDataDistribution: {} },
  { $match: { ns: namespace } },
]).toArray();
const ventasPorShard = distribucion.shards.map(({ shardName, numOwnedDocuments }) => ({
  shard: shardName,
  ventas: numOwnedDocuments,
}));

printjson({ coleccion: namespace, shardKey: claveActual, totalVentas: ventas.countDocuments({}), ventasPorShard });
if (ventasPorShard.filter(({ ventas }) => Number(ventas) > 0).length !== 2) {
  throw new Error("Se esperaban ventas repartidas entre los dos shards.");
}
