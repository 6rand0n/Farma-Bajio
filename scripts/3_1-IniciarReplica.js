const miembros = ["replica1:27017", "replica2:27017", "replica3:27017"];

try {
  rs.status();
} catch (error) {
  if (error.code !== 94) throw error;
  const resultado = rs.initiate({
    _id: "rsRecetas",
    members: miembros.map((host, _id) => ({ _id, host })),
  });
  if (resultado.ok !== 1) throw new Error("No se pudo iniciar rsRecetas.");
}

for (let intento = 0; intento < 45; intento++) {
  const estado = rs.status();
  const roles = estado.members.map(({ name, stateStr, health }) => ({
    servidor: name,
    estado: stateStr,
    salud: health,
  }));
  const primarios = roles.filter(({ estado, salud }) => estado === "PRIMARY" && salud === 1).length;
  const secundarios = roles.filter(({ estado, salud }) => estado === "SECONDARY" && salud === 1).length;
  if (primarios === 1 && secundarios === 2) {
    printjson({ replicaSet: estado.set, miembros: roles });
    quit(0);
  }
  sleep(1000);
}
throw new Error("rsRecetas no llegó a tener un primario y dos secundarios activos.");
