const ventas = db.getSiblingDB("farmabajio").ventas;
const porFolio = { folio: "V01234" };
const porSucursal = { sucursal: "Jalisco" };

const venta = ventas.findOne(porFolio);
if (!venta) throw new Error("Ejecuta 4_2-CargaDeVentas.js antes de consultar las ventas.");
printjson({ ventaPorFolio: venta });

function consultar(filtro) {
  const plan = ventas.find(filtro).explain("executionStats");
  const { executionStages, nReturned } = plan.executionStats;
  const shards = executionStages.shards ?? plan.queryPlanner.winningPlan.shards;
  if (!Array.isArray(shards)) throw new Error("El plan no incluye los shards consultados.");

  printjson({
    filtro,
    ventasEncontradas: nReturned,
    totalShardsConsultados: shards.length,
    shardsConsultados: shards.map(({ shardName }) => shardName),
  });
}

consultar(porFolio);
consultar(porSucursal);
