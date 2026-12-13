const admin = db.getSiblingDB("admin");
const shardsEsperados = [
  { nombre: "shard1", conexion: "rsShard1/shard1:27017" },
  { nombre: "shard2", conexion: "rsShard2/shard2:27017" },
];

const registrados = admin.runCommand({ listShards: 1 }).shards;
for (const { nombre, conexion } of shardsEsperados) {
  if (!registrados.some(({ _id }) => _id === nombre)) {
    admin.runCommand({ addShard: conexion, name: nombre });
  }
}

const resultado = admin.runCommand({ listShards: 1 });
printjson({ totalShards: resultado.shards.length, listShards: resultado.shards });
