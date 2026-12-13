# FarmaBajío

Proyecto de examen de Ingenieria de datos 7°C

Para levantar el proyecto es necesario docker. Dentro de la carpeta del proyecto ejecutar estos comandos:

## II. Recetas e índice

```powershell
# Levantar MongoDB
docker compose up -d --wait

# 2.2 Validar recetas y guardar una receta valida
docker compose exec -T mongo mongosh --quiet --file /scripts/2_2-ValidacionDeRecetas.js

# 2.3 Cargar 10,000 recetas y comparar la consulta antes y después del índice
docker compose exec -T mongo mongosh --quiet --file /scripts/2_3-CargaDeDatos.js
```

## III. Replicación

Ejecuta los comandos en orden. El último detiene el primario, mide la elección y lo vuelve a iniciar.

```powershell
# Levantar los tres servidores de MongoDB y esperar a que estén disponibles
docker compose --profile replica up -d --wait replica1 replica2 replica3

# 3.1 Inicializar el replica set y mostrar el primario y los dos secundarios
docker compose --profile replica exec -T replica1 mongosh --quiet --file /scripts/3_1-IniciarReplica.js

# 3.2 Guardar dos recetas en el primario y comprobar que aparecen en un secundario
docker compose --profile replica exec -T replica1 mongosh "mongodb://replica1:27017,replica2:27017,replica3:27017/farmabajio?replicaSet=rsRecetas" --quiet --file /scripts/3_2-ProbarReplicacion.js

# 3.3 Apagar el primario, medir cuánto tarda en elegirse otro y verificar con qué rol regresa el anterior
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\3_3-ProbarEleccion.ps1
```

## IV. Sharding de ventas

```powershell
# 4.1 Levantar el servidor de configuración y los dos shards
docker compose --profile sharding up -d --wait cfg shard1 shard2

# 4.1 Inicializar los tres replica sets del clúster
docker compose --profile sharding exec -T cfg mongosh --quiet --file /scripts/4_1-IniciarReplicaSets.js

# 4.1 Levantar mongos, registrar los dos shards y mostrar la lista
docker compose --profile sharding up -d --wait mongos
docker compose --profile sharding exec -T mongos mongosh --quiet --file /scripts/4_1-RegistrarShards.js

# 4.2 Fragmentar ventas por folio con hash, cargar 50,000 ventas y contar por shard
docker compose --profile sharding exec -T mongos mongosh --quiet --file /scripts/4_2-CargaDeVentas.js

# 4.3 Consultar ventas por folio y sucursal y mostrar los shards visitados
docker compose --profile sharding exec -T mongos mongosh --quiet --file /scripts/4_3-ConsultarVentas.js
```

Para detener los contenedores, ejecuta `docker compose --profile replica --profile sharding down`.