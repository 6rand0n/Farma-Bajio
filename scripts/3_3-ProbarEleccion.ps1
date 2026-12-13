$ErrorActionPreference = 'Stop'

function Get-Roles {
    param([string[]] $Servicios)

    $ErrorActionPreference = 'Continue'
    $consulta = 'const h = db.hello(); print(h.isWritablePrimary ? 1 : h.secondary ? 2 : 0)'
    foreach ($servicio in $Servicios) {
        $respuesta = docker compose --profile replica exec -T $servicio mongosh --quiet --eval $consulta 2>$null
        if ($LASTEXITCODE -ne 0) { continue }

        $estado = switch ($respuesta | Select-Object -Last 1) {
            '1' { 'PRIMARY' }
            '2' { 'SECONDARY' }
            default { 'EN TRANSICION' }
        }
        [pscustomobject]@{ servicio = $servicio; servidor = "${servicio}:27017"; estado = $estado }
    }
}

$servicios = @('replica1', 'replica2', 'replica3')
$inicial = @(Get-Roles -Servicios $servicios)
$anterior = $inicial | Where-Object { $_.estado -eq 'PRIMARY' }
$secundarios = @($inicial | Where-Object { $_.estado -eq 'SECONDARY' })
if (-not $anterior -or $secundarios.Count -ne 2) {
    throw 'La prueba requiere un primario y dos secundarios activos.'
}

$servicioAnterior = $anterior.servicio
$candidatos = @($secundarios.servicio)
Write-Host "Primario inicial: $($anterior.servidor)"
$inicial | Format-Table servidor, estado -AutoSize | Out-Host

$reloj = [Diagnostics.Stopwatch]::StartNew()
docker compose --profile replica kill -s SIGKILL $servicioAnterior
if ($LASTEXITCODE -ne 0) { throw "No se pudo apagar $servicioAnterior." }

try {
    do {
        $durante = @(Get-Roles -Servicios $candidatos)
        $nuevo = $durante | Where-Object { $_.estado -eq 'PRIMARY' }
        if ($nuevo) { break }
        Start-Sleep -Milliseconds 500
    } while ($reloj.Elapsed.TotalSeconds -lt 60)

    $reloj.Stop()
    if (-not $nuevo) { throw 'No se observó un nuevo primario en 60 segundos.' }
    Write-Host ('Nuevo primario: {0}. Tiempo observado: {1:N2} segundos.' -f $nuevo.servidor, $reloj.Elapsed.TotalSeconds)
    $durante += [pscustomobject]@{ servidor = $anterior.servidor; estado = 'APAGADO' }
    $durante | Format-Table servidor, estado -AutoSize | Out-Host
} finally {
    docker compose --profile replica start $servicioAnterior
    if ($LASTEXITCODE -ne 0) { throw "No se pudo volver a iniciar $servicioAnterior." }
}

$reloj.Restart()
do {
    $regreso = Get-Roles -Servicios $servicioAnterior | Where-Object { $_.estado -in @('PRIMARY', 'SECONDARY') }
    if ($regreso) { break }
    Start-Sleep -Seconds 1
} while ($reloj.Elapsed.TotalSeconds -lt 45)

if (-not $regreso) { throw "El nodo $servicioAnterior sigue reincorporándose al conjunto." }
Get-Roles -Servicios $servicios | Format-Table servidor, estado -AutoSize | Out-Host
Write-Host "El primario anterior regresó como $($regreso.estado)."
