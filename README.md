# FarmaBajío

Proyecto de examen de Ingenieria de datos 7°C

Para levantar el proyecto es necesario docker. Dentro de la carpeta del proyecto ejecutar estos comandos:

```powershell
# Levantar MongoDB
docker compose up -d --wait

# 2.2 Validar recetas y guardar una receta valida
docker compose exec -T mongo mongosh --quiet --file /scripts/2_2-ValidacionDeRecetas.js

# 2.3 Cargar 10,000 recetas y comparar la consulta antes y después del índice
docker compose exec -T mongo mongosh --quiet --file /scripts/2_3-CargaDeDatos.js
```

Para detener MongoDB, ejecuta `docker compose down`.