<#
.SYNOPSIS
  Verifica que la máquina tenga lo necesario para trabajar en este repo.

.DESCRIPTION
  DECLARATIVO: los requisitos viven en la tabla $Requisitos. Agregar un chequeo = agregar una fila.
  Pensado para que lo corra un humano O un agente: la salida dice QUÉ falta y CÓMO instalarlo,
  y el exit code permite usarlo en CI.

.PARAMETER Perfil
  base    → lo mínimo para compilar y commitear (default)
  movil   → base + Android/JDK (repos con Capacitor)
  todo    → todos los chequeos

.PARAMETER Json
  Salida JSON en vez de tabla. Para que un agente la parsee.

.EXAMPLE
  .\verificar-entorno.ps1
  .\verificar-entorno.ps1 -Perfil movil
  .\verificar-entorno.ps1 -Json

.NOTES
  Exit 0 = todo lo obligatorio presente. Exit 1 = falta algo obligatorio.
  Los WARN (opcionales) nunca cambian el exit code.
#>
[CmdletBinding()]
param(
    [ValidateSet('base', 'movil', 'todo')]
    [string]$Perfil = 'base',

    # Mail con el que DEBEN salir los commits. Si se pasa, no alcanza con que
    # user.email exista: tiene que ser exactamente este.
    # Vacio = solo se chequea presencia (ver el PorQue de ese requisito).
    [string]$MailEsperado = '',

    [switch]$Json
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------------------
# Helpers de verificación. Cada uno devuelve la versión/valor encontrado, o $null.
# ---------------------------------------------------------------------------

function Test-Comando {
    <# ¿Está el ejecutable en PATH? Devuelve la primera línea de --version. #>
    param([string]$Exe, [string]$VersionArg = '--version')
    if (-not (Get-Command $Exe -ErrorAction SilentlyContinue)) { return $null }
    try {
        $salida = & $Exe $VersionArg 2>&1 | Select-Object -First 1
        if ([string]::IsNullOrWhiteSpace($salida)) { return 'instalado' }
        return ($salida -replace '^\s+|\s+$', '')
    } catch {
        # Está en PATH pero --version falla (p. ej. java escribe en stderr): igual cuenta.
        return 'instalado'
    }
}

function Test-ConfigGit {
    param([string]$Clave)
    $v = git config --global $Clave 2>$null
    if ([string]::IsNullOrWhiteSpace($v)) { return $null }
    return $v
}

function Test-VariableEntorno {
    param([string]$Nombre)
    $v = [Environment]::GetEnvironmentVariable($Nombre)
    if ([string]::IsNullOrWhiteSpace($v)) { return $null }
    return $v
}

function Get-VersionMayor {
    <# Extrae el primer número de una cadena de versión: "v24.4.0" -> 24 #>
    param([string]$Texto)
    if ($Texto -match '(\d+)') { return [int]$Matches[1] }
    return $null
}

# ---------------------------------------------------------------------------
# LOS REQUISITOS. Esto es lo único que se edita normalmente.
#
#   Nombre     : cómo se muestra
#   Perfiles   : en qué perfiles aplica
#   Obligatorio: $false => WARN, nunca rompe el exit code
#   Verificar  : scriptblock; devuelve el valor encontrado o $null
#   MinMayor   : (opcional) versión mayor mínima
#   Instalar   : comando o URL para resolverlo
#   PorQue     : qué se rompe si falta. NO decorativo: es lo que decide si vale la pena instalarlo.
# ---------------------------------------------------------------------------

$Requisitos = @(
    @{ Nombre = 'Node.js'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $true
       Verificar = { Test-Comando node }; MinMayor = 22
       Instalar = 'winget install OpenJS.NodeJS.LTS'
       PorQue = 'El proyecto declara engines.node >=22. Con 18 el CI pasa y local falla (o al revés), en silencio.' }

    @{ Nombre = 'npm'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $true
       Verificar = { Test-Comando npm }
       Instalar = 'Viene con Node.js'
       PorQue = 'Gestor de paquetes del proyecto. NO mezclar con bun/yarn: dos lockfiles = build irreproducible.' }

    @{ Nombre = 'git'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $true
       Verificar = { Test-Comando git }
       Instalar = 'winget install Git.Git'
       PorQue = 'Obvio, pero el script lo verifica igual porque todo lo demás asume que está.' }

    @{ Nombre = 'gitleaks'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $true
       Verificar = { Test-Comando gitleaks 'version' }; MinMayor = 8
       Instalar = 'winget install gitleaks   (luego REINICIAR la terminal: winget lo agrega al PATH de usuario)'
       PorQue = 'Es LO UNICO que frena un secreto antes del commit. Sin esto el pre-commit corta el commit (no te deja pasar). Ya pasó una vez: un git add -A metió un dump de cliente al repo. Se exige v8+ porque el hook usa "gitleaks git --staged" y en v7 ese subcomando no existe.' }

    @{ Nombre = 'git: init.defaultBranch'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $true
       Verificar = { Test-ConfigGit 'init.defaultBranch' }
       Instalar = 'git config --global init.defaultBranch main'
       PorQue = 'Sin esto, cada repo nuevo nace en master y hay que renombrar a mano.' }

    @{ Nombre = 'git: user.email'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $true
       Verificar = { Test-ConfigGit 'user.email' }
       ValorEsperado = $MailEsperado
       Instalar = 'git config --global user.email "TU_EMAIL"'
       PorQue = 'Commits sin identidad no se atribuyen en GitHub. OJO: sin -MailEsperado esto solo verifica que HAYA un mail, no que sea el correcto. Caso real: 1480 commits salieron con un mail viejo durante meses y este chequeo daba OK las dos veces que se corrio. Un chequeo de presencia no es un chequeo de correctitud.' }

    @{ Nombre = 'Deno'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $false
       Verificar = { Test-Comando deno }
       Instalar = 'winget install DenoLand.Deno   (luego REINICIAR la terminal)'
       PorQue = 'Las Edge Functions de Supabase corren en Deno. Sin Deno no hay forma de correr "deno check" ni "deno test" sobre supabase/functions/, y esos archivos NO los cubre ningun tsconfig del proyecto (usan imports por URL). Resultado: codigo desplegado sin ninguna verificacion estatica. Caso real: 6 edge functions, 0 chequeos. Solo hace falta si el repo tiene supabase/functions/.' }

    @{ Nombre = 'Supabase CLI'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $false
       Verificar = { Test-Comando supabase }
       Instalar = 'npm i -g supabase  |  scoop install supabase'
       PorQue = 'Necesario para migraciones y para tareas contra la nube. NO hace falta para la base local (esa va por supa, que corre el CLI en el server). Ojo: si se instalo por scoop, se actualiza con "scoop update supabase" (winget NO lo ve).' }

    @{ Nombre = 'GitHub CLI (gh)'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $false
       Verificar = { Test-Comando gh }
       Instalar = 'winget install GitHub.cli   (despues: gh auth login)'
       PorQue = 'Consultar PRs, checks de CI y estado del Quality Gate desde la terminal. Sin esto hay que ir al navegador para saber si un PR paso, y un agente no puede verificarlo.' }

    @{ Nombre = 'Infisical CLI'; Perfiles = @('base', 'movil', 'todo'); Obligatorio = $false
       Verificar = { Test-Comando infisical }
       Instalar = 'winget install infisical.infisical   (el id es ese, NO Infisical.CLI)'
       PorQue = 'Los secretos dejan de vivir en .env: se arranca con "infisical run -- npm run dev". Opcional mientras el repo siga usando .env.' }

    @{ Nombre = 'supa (base local en el Docker del server)'; Perfiles = @('todo'); Obligatorio = $false
       Verificar = { Test-Comando supa }
       Instalar = 'Ver docs/docker-en-el-server.md del hub (guarnold-hub): copiar supa.cmd, el shim y supa.ps1 a una carpeta del PATH y tener la clave SSH autorizada en el server'
       PorQue = 'Lo usa "supa start" para la base local. Docker NO se instala en la PC (nada de Docker Desktop): la base corre en el Docker del server y supa corre el CLI de Supabase alla, asi que el Supabase CLI local tampoco hace falta para eso. Sin supa (y sin un Docker propio) no corren los tests de RLS ni el E2E completo. Si supa no aparece: es un problema de instalacion o de acceso al server, no que el server este caido; el detalle esta en el doc del hub.' }

    @{ Nombre = 'JDK 21'; Perfiles = @('movil', 'todo'); Obligatorio = $true
       Verificar = { Test-VariableEntorno 'JAVA_HOME' }
       Instalar = 'winget install EclipseAdoptium.Temurin.21.JDK'
       PorQue = 'Gradle necesita JAVA_HOME apuntando a un JDK 21. Con otra major, el build de Android falla con errores poco claros.' }

    @{ Nombre = 'Android SDK (ANDROID_HOME)'; Perfiles = @('movil', 'todo'); Obligatorio = $true
       Verificar = { Test-VariableEntorno 'ANDROID_HOME' }
       Instalar = 'Android Studio > SDK Manager. Luego setear ANDROID_HOME (normalmente %LOCALAPPDATA%\Android\Sdk)'
       PorQue = 'Capacitor y Gradle lo buscan por variable de entorno. Que "adb" ande NO implica que esté seteada.' }

    @{ Nombre = 'adb'; Perfiles = @('movil', 'todo'); Obligatorio = $false
       Verificar = { Test-Comando adb }
       Instalar = 'Viene con el Android SDK (platform-tools en PATH)'
       PorQue = 'Para instalar el APK en un dispositivo real y leer logcat.' }
)

# ---------------------------------------------------------------------------
# Motor
# ---------------------------------------------------------------------------

$aplicables = $Requisitos | Where-Object { $Perfil -eq 'todo' -or $_.Perfiles -contains $Perfil }
$resultados = @()

foreach ($req in $aplicables) {
    $valor = $null
    try { $valor = & $req.Verificar } catch { $valor = $null }

    $estado = 'OK'
    $detalle = $valor

    if ($null -eq $valor) {
        $estado = if ($req.Obligatorio) { 'FALTA' } else { 'OPCIONAL' }
        $detalle = '—'
    }
    elseif ($req.ContainsKey('ValorEsperado') -and $req.ValorEsperado -and $valor -ne $req.ValorEsperado) {
        # Presente pero con OTRO valor. Es su propio estado: decir "falta" seria mentira,
        # y decir "OK" es exactamente el bug que este estado existe para no repetir.
        $estado = if ($req.Obligatorio) { 'DISTINTO' } else { 'OPCIONAL' }
        $detalle = "$valor  (se esperaba: $($req.ValorEsperado))"
    }
    elseif ($req.ContainsKey('MinMayor') -and $req.MinMayor) {
        $mayor = Get-VersionMayor $valor
        if ($null -ne $mayor -and $mayor -lt $req.MinMayor) {
            # Instalado pero viejo. Es su propio estado: "instalalo" sería un consejo equivocado.
            $estado = if ($req.Obligatorio) { 'VIEJO' } else { 'OPCIONAL' }
            $detalle = "$valor (se requiere >= $($req.MinMayor))"
        }
    }

    $resultados += [pscustomobject]@{
        Requisito   = $req.Nombre
        Estado      = $estado
        Detalle     = $detalle
        Obligatorio = $req.Obligatorio
        Instalar    = $req.Instalar
        PorQue      = $req.PorQue
    }
}

$rotos = @($resultados | Where-Object { $_.Estado -in @('FALTA', 'VIEJO', 'DISTINTO') })

if ($Json) {
    [pscustomobject]@{
        perfil    = $Perfil
        ok        = ($rotos.Count -eq 0)
        problemas = $rotos.Count
        chequeos  = $resultados
    } | ConvertTo-Json -Depth 5
    exit ($(if ($rotos.Count -eq 0) { 0 } else { 1 }))
}

Write-Host ""
Write-Host "  Verificacion de entorno — perfil: $Perfil" -ForegroundColor Cyan
Write-Host ""

foreach ($r in $resultados) {
    $color, $icono = switch ($r.Estado) {
        'OK'       { 'Green',      'OK  '; break }
        'FALTA'    { 'Red',        'FALTA'; break }
        'VIEJO'    { 'Red',        'VIEJO'; break }
        'DISTINTO' { 'Red',        'DISTINTO'; break }
        'OPCIONAL' { 'DarkYellow', 'AUSENTE'; break }
    }
    Write-Host ("  [{0,-7}] {1,-30} {2}" -f $icono, $r.Requisito, $r.Detalle) -ForegroundColor $color
}

Write-Host ""

if ($rotos.Count -gt 0) {
    Write-Host "  Hay que resolver esto (falta, esta viejo, o no es el valor esperado):" -ForegroundColor Red
    Write-Host ""
    foreach ($r in $rotos) {
        Write-Host "  * $($r.Requisito)" -ForegroundColor Red
        Write-Host "      por que : $($r.PorQue)" -ForegroundColor Gray
        Write-Host "      instalar: $($r.Instalar)" -ForegroundColor White
        Write-Host ""
    }
} else {
    Write-Host "  Todo lo obligatorio esta presente." -ForegroundColor Green
    Write-Host ""
}

$ausentes = @($resultados | Where-Object { $_.Estado -eq 'OPCIONAL' })
if ($ausentes.Count -gt 0) {
    Write-Host "  Opcionales ausentes (no rompen nada hoy):" -ForegroundColor DarkYellow
    foreach ($r in $ausentes) {
        Write-Host "  * $($r.Requisito) — $($r.PorQue)" -ForegroundColor Gray
        Write-Host "      instalar: $($r.Instalar)" -ForegroundColor DarkGray
    }
    Write-Host ""
}

exit ($(if ($rotos.Count -eq 0) { 0 } else { 1 }))
