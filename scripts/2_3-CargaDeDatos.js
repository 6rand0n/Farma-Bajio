const farmacia = db.getSiblingDB("farmabajio");
const recetas = farmacia.recetas;
const coleccion = farmacia.getCollectionInfos({ name: "recetas" })[0];
if (!coleccion || !coleccion.options || !coleccion.options.validator) {
  throw new Error("Ejecuta primero 2_2-ValidacionDeRecetas.js.");
}

const sucursales = ["Aguascalientes", "Zacatecas", "Jalisco"];
const medicamentos = [
  { medicamentoId: "M001", dosis: "1 cada 8 hrs" },
  { medicamentoId: "M002", dosis: "1 cada 12 hrs" },
  { medicamentoId: "M003", dosis: "1 cada 24 hrs" },
  { medicamentoId: "M004", dosis: "2 cada 12 hrs" },
  { medicamentoId: "M005", dosis: "1 cada 6 hrs" },
  { medicamentoId: "M006", dosis: "1 cada 12 hrs" },
];
const total = 10000;
const tamanoLote = 1000;

for (let inicio = 0; inicio < total; inicio += tamanoLote) {
  const operaciones = Array.from({ length: tamanoLote }, (_, posicion) => {
    const i = inicio + posicion;
    const _id = `R${String(i + 1).padStart(5, "0")}`;
    const receta = {
      _id,
      pacienteId: `P${String((i % 1000) + 1).padStart(4, "0")}`,
      medicoId: `MED${String((i % 8) + 1).padStart(2, "0")}`,
      fecha: new Date(Date.UTC(2026, 0, 7 + Math.floor(i / 100), 16, 30)),
      sucursal: sucursales[i % sucursales.length],
      medicamentos: [medicamentos[i % medicamentos.length]],
    };
    return { replaceOne: { filter: { _id }, replacement: receta, upsert: true } };
  });
  recetas.bulkWrite(operaciones, { ordered: false });
}

printjson({ totalRecetas: recetas.countDocuments({}), muestra: recetas.findOne({ _id: "R00001" }) });

const filtro = { pacienteId: "P0001" };
const nombreIndice = "recetas_por_paciente";
if (recetas.getIndexes().some(({ name }) => name === nombreIndice)) {
  recetas.dropIndex(nombreIndice);
}

function medir(prueba) {
  const explicacion = recetas.find(filtro).explain("executionStats");
  const { winningPlan } = explicacion.queryPlanner;
  const estadisticas = explicacion.executionStats;
  const etapas = [];
  let indice = null;

  for (let etapa = winningPlan.queryPlan ?? winningPlan; etapa; etapa = etapa.inputStage) {
    etapas.push(etapa.stage);
    if (etapa.indexName) indice = etapa.indexName;
  }

  printjson({
    prueba,
    filtro,
    etapas,
    indice,
    nReturned: estadisticas.nReturned,
    totalDocsExamined: estadisticas.totalDocsExamined,
    totalKeysExamined: estadisticas.totalKeysExamined,
    executionTimeMillis: estadisticas.executionTimeMillis,
  });
}

medir("Antes del índice");
recetas.createIndex({ pacienteId: 1 }, { name: nombreIndice });
medir("Después del índice");
