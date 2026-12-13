const servidores = [
  { nombre: "rsConfig", host: "cfg:27017", configsvr: true },
  { nombre: "rsShard1", host: "shard1:27017" },
  { nombre: "rsShard2", host: "shard2:27017" },
];

for (const { nombre, host, configsvr } of servidores) {
  const conexion = new Mongo(`mongodb://${host}/?directConnection=true&serverSelectionTimeoutMS=5000`);
  const admin = conexion.getDB("admin");

  try {
    admin.runCommand({ replSetGetStatus: 1 });
  } catch (error) {
    if (error.code !== 94) throw error;
    const configuracion = { _id: nombre, members: [{ _id: 0, host }] };
    if (configsvr) configuracion.configsvr = true;
    admin.runCommand({ replSetInitiate: configuracion });
  }

  let estado = admin.runCommand({ hello: 1 });
  for (let intento = 0; !estado.isWritablePrimary && intento < 30; intento++) {
    sleep(1000);
    estado = admin.runCommand({ hello: 1 });
  }
  if (!estado.isWritablePrimary || estado.setName !== nombre) {
    throw new Error(`El replica set ${nombre} no quedó listo en ${host}.`);
  }
  printjson({ replicaSet: estado.setName, servidor: estado.me, primario: estado.isWritablePrimary });
}
