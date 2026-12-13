const farmacia = db.getSiblingDB("farmabajio");
const admin = farmacia.getSiblingDB("admin");
const estado = admin.runCommand({ replSetGetStatus: 1 });
const primario = estado.members.find(({ stateStr, health }) => stateStr === "PRIMARY" && health === 1);
const secundario = estado.members.find(({ stateStr, health }) => stateStr === "SECONDARY" && health === 1);
if (!primario || !secundario) throw new Error("Primero inicia rsRecetas con el script 3.1.");

const recetas = [
  {
    _id: new ObjectId(),
    pacienteId: "P0042",
    medicoId: "MED03",
    fecha: ISODate("2026-02-12T11:15:00-06:00"),
    sucursal: "Zacatecas",
    medicamentos: [{ medicamentoId: "M002", dosis: "1 cada 12 hrs" }],
  },
  {
    _id: new ObjectId(),
    pacienteId: "P0108",
    medicoId: "MED05",
    fecha: ISODate("2026-02-12T12:40:00-06:00"),
    sucursal: "Jalisco",
    medicamentos: [{ medicamentoId: "M001", dosis: "1 cada 8 hrs" }],
  },
];

const confirmacion = farmacia.recetas.insertMany(recetas, {
  writeConcern: { w: "majority", wtimeout: 10000 },
});
const ids = recetas.map(({ _id }) => _id);
printjson({ escrituraEn: primario.name, confirmada: confirmacion.acknowledged, recetasInsertadas: ids });

const conexion = new Mongo(`mongodb://${secundario.name}/?directConnection=true&readPreference=secondary&serverSelectionTimeoutMS=5000`);
const farmaciaSecundaria = conexion.getDB("farmabajio");
const rol = farmaciaSecundaria.getSiblingDB("admin").runCommand({ hello: 1 });
if (!rol.secondary) throw new Error(`${secundario.name} no está en estado SECONDARY.`);

const filtro = { _id: { $in: ids } };
for (let intento = 0; intento < 20; intento++) {
  const copias = farmaciaSecundaria.recetas.find(filtro).sort({ _id: 1 }).toArray();
  if (copias.length === ids.length) {
    printjson({ lecturaEn: rol.me, secondary: rol.secondary, recetasReplicadas: copias });
    quit(0);
  }
  sleep(500);
}
throw new Error(`No llegaron las dos recetas al secundario ${secundario.name}.`);
