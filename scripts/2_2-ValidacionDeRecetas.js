const farmacia = db.getSiblingDB("farmabajio");
const recetas = farmacia.recetas;

const reglas = {
  validationLevel: "strict",
  validationAction: "error",
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["pacienteId", "medicoId", "fecha", "sucursal", "medicamentos"],
      properties: {
        pacienteId: { bsonType: "string", minLength: 1 },
        medicoId: { bsonType: "string", minLength: 1 },
        fecha: { bsonType: "date" },
        sucursal: { enum: ["Aguascalientes", "Zacatecas", "Jalisco"] },
        medicamentos: {
          bsonType: "array",
          minItems: 1,
          items: {
            bsonType: "object",
            required: ["medicamentoId", "dosis"],
            properties: {
              medicamentoId: { bsonType: "string", minLength: 1 },
              dosis: { bsonType: "string", minLength: 1 },
            },
          },
        },
      },
    },
  },
};

const configuracion = farmacia.getCollectionNames().includes("recetas")
  ? farmacia.runCommand({ collMod: "recetas", ...reglas })
  : farmacia.createCollection("recetas", reglas);
if (configuracion.ok !== 1) throw new Error("No se pudo activar el validador de recetas.");
printjson({ coleccion: "farmabajio.recetas", validacion: "activa" });

const camposComunes = {
  medicoId: "MED01",
  fecha: ISODate("2026-01-07T10:30:00-06:00"),
  sucursal: "Aguascalientes",
};
const medicamento = { medicamentoId: "M001", dosis: "1 cada 8 hrs" };

const casosInvalidos = [
  {
    caso: "Sin paciente",
    documento: { ...camposComunes, medicamentos: [medicamento] },
  },
  {
    caso: "Sin campo medicamentos",
    documento: { ...camposComunes, pacienteId: "P0001" },
  },
  {
    caso: "Con lista de medicamentos vacía",
    documento: { ...camposComunes, pacienteId: "P0001", medicamentos: [] },
  },
];

for (const { caso, documento } of casosInvalidos) {
  try {
    recetas.insertOne(documento);
  } catch (error) {
    if (error.code !== 121) throw error;
    printjson({ caso, codigo: error.code, resultado: error.message });
    continue;
  }
  throw new Error(`MongoDB aceptó una receta inválida: ${caso}.`);
}

const recetaValida = {
  _id: "R00001",
  pacienteId: "P0001",
  ...camposComunes,
  medicamentos: [medicamento],
};
const filtro = { _id: recetaValida._id };

const escritura = recetas.replaceOne(filtro, recetaValida, { upsert: true });
const guardada = recetas.findOne(filtro);
if (!escritura.acknowledged || !guardada) {
  throw new Error("No se pudo confirmar la escritura de la receta válida.");
}

printjson({ caso: "Receta válida", resultado: "Guardada", escritura, documento: guardada });
