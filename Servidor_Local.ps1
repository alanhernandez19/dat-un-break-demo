param(
    [ValidateRange(1024, 65535)]
    [int]$Puerto = 8000,
    [switch]$SinNavegador
)

$ErrorActionPreference = 'Stop'
$directorio = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'dist'))
$inicio = Join-Path $directorio 'index.html'
if (-not (Test-Path -LiteralPath $inicio -PathType Leaf)) {
    throw 'No se encontro dist/index.html. Extrae la carpeta completa del ZIP.'
}
$raiz = $directorio + [System.IO.Path]::DirectorySeparatorChar
$url = "http://127.0.0.1:$Puerto/"
$tipos = @{
    '.html' = 'text/html; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'
    '.js' = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.webp' = 'image/webp'
    '.png' = 'image/png'
    '.jpg' = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.woff2' = 'font/woff2'
    '.txt' = 'text/plain; charset=utf-8'
}

function Enviar-Respuesta {
    param(
        [System.IO.Stream]$Conexion,
        [string]$Estado,
        [string]$Tipo,
        [byte[]]$Datos,
        [bool]$SoloCabeceras
    )
    $cabeceras = "HTTP/1.1 $Estado`r`nContent-Type: $Tipo`r`nContent-Length: $($Datos.Length)`r`nConnection: close`r`nX-Content-Type-Options: nosniff`r`n`r`n"
    $prefijo = [System.Text.Encoding]::ASCII.GetBytes($cabeceras)
    $Conexion.Write($prefijo, 0, $prefijo.Length)
    if (-not $SoloCabeceras -and $Datos.Length -gt 0) {
        $Conexion.Write($Datos, 0, $Datos.Length)
    }
    $Conexion.Flush()
}

$servidor = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Puerto)
try {
    $servidor.Start()
    Write-Host "DaT Un Break esta disponible en $url"
    Write-Host 'Mantén esta ventana abierta. Presiona Ctrl+C para detener el servidor.'
    if (-not $SinNavegador) {
        Start-Process $url
    }

    while ($true) {
        if (-not $servidor.Pending()) {
            Start-Sleep -Milliseconds 40
            continue
        }
        $cliente = $servidor.AcceptTcpClient()
        $lector = $null
        try {
            $cliente.ReceiveTimeout = 1500
            $cliente.SendTimeout = 2500
            $conexion = $cliente.GetStream()
            $lector = [System.IO.StreamReader]::new($conexion, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $peticion = $lector.ReadLine()
            if ($peticion -notmatch '^(GET|HEAD) (/[^ ]*) HTTP/1\.[01]$') {
                Enviar-Respuesta $conexion '400 Bad Request' 'text/plain' ([byte[]]@()) $true
                continue
            }
            $metodo = $Matches[1]
            $relativa = [System.Uri]::UnescapeDataString(($Matches[2] -split '\?',2)[0].TrimStart('/'))
            if ([string]::IsNullOrEmpty($relativa)) {
                $relativa = 'index.html'
            }
            for ($i = 0; $i -lt 64; $i++) {
                if ([string]::IsNullOrEmpty($lector.ReadLine())) { break }
            }
            $archivo = [System.IO.Path]::GetFullPath((Join-Path $directorio $relativa))
            if (-not $archivo.StartsWith($raiz, [System.StringComparison]::OrdinalIgnoreCase) -or
                -not (Test-Path -LiteralPath $archivo -PathType Leaf)) {
                Enviar-Respuesta $conexion '404 Not Found' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('Archivo no encontrado.')) ($metodo -eq 'HEAD')
                continue
            }
            $tipo = $tipos[[System.IO.Path]::GetExtension($archivo).ToLowerInvariant()]
            if (-not $tipo) { $tipo = 'application/octet-stream' }
            Enviar-Respuesta $conexion '200 OK' $tipo ([System.IO.File]::ReadAllBytes($archivo)) ($metodo -eq 'HEAD')
        } catch {
            Write-Verbose $_.Exception.Message
        } finally {
            if ($lector) { $lector.Dispose() }
            $cliente.Dispose()
        }
    }
} finally {
    $servidor.Stop()
}
