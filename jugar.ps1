param(
  [int]$Puerto = 8080,
  [switch]$SinNavegador
)

$ErrorActionPreference = 'Stop'
$Raiz = [System.IO.Path]::GetFullPath($PSScriptRoot)

$Mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.mjs'  = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.ico'  = 'image/x-icon'
}

$Listener = $null
for ($intento = 0; $intento -lt 20; $intento++) {
  $p = $Puerto + $intento
  try {
    $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $p)
    $l.Start()
    $Listener = $l
    $Puerto = $p
    break
  } catch {
    # Puerto ocupado, probamos el siguiente
  }
}

if (-not $Listener) {
  Write-Error "No se pudo abrir ningún puerto en 127.0.0.1 a partir de $Puerto."
  exit 1
}

$Url = "http://127.0.0.1:$Puerto/"
Write-Host ""
Write-Host "  VALENCIA INVADERS: CAMINO A LA PAU" -ForegroundColor Cyan
Write-Host "  Servidor local activo en $Url" -ForegroundColor Green
Write-Host "  Pulsa Ctrl+C o cierra esta ventana para detenerlo." -ForegroundColor DarkGray
Write-Host ""

if (-not $SinNavegador) {
  Start-Process $Url
}

function Enviar-Respuesta {
  param($Stream, [int]$Codigo, [string]$Estado, [string]$Tipo, [byte[]]$Cuerpo)
  $cab = "HTTP/1.1 $Codigo $Estado`r`nContent-Type: $Tipo`r`nContent-Length: $($Cuerpo.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $cabBytes = [System.Text.Encoding]::ASCII.GetBytes($cab)
  $Stream.Write($cabBytes, 0, $cabBytes.Length)
  if ($Cuerpo.Length -gt 0) {
    $Stream.Write($Cuerpo, 0, $Cuerpo.Length)
  }
}

try {
  while ($true) {
    $Cliente = $Listener.AcceptTcpClient()
    try {
      $Stream = $Cliente.GetStream()
      $Stream.ReadTimeout = 3000
      $Lector = [System.IO.StreamReader]::new($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $Linea = $Lector.ReadLine()
      while ($true) {
        $h = $Lector.ReadLine()
        if ([string]::IsNullOrEmpty($h)) { break }
      }

      if (-not $Linea) { continue }
      $Partes = $Linea.Split(' ')
      if ($Partes.Length -lt 2) { continue }
      $RutaCruda = $Partes[1].Split('?')[0]
      $RutaDec = [System.Uri]::UnescapeDataString($RutaCruda).TrimStart('/')
      if ([string]::IsNullOrEmpty($RutaDec)) { $RutaDec = 'index.html' }
      $RutaRel = $RutaDec.Replace('/', [System.IO.Path]::DirectorySeparatorChar)
      $Archivo = [System.IO.Path]::GetFullPath((Join-Path $Raiz $RutaRel))

      if (-not $Archivo.StartsWith($Raiz, [System.StringComparison]::OrdinalIgnoreCase)) {
        $msg = [System.Text.Encoding]::UTF8.GetBytes('403 Forbidden')
        Enviar-Respuesta $Stream 403 'Forbidden' 'text/plain; charset=utf-8' $msg
        continue
      }

      if ((Test-Path $Archivo -PathType Container)) {
        $Archivo = Join-Path $Archivo 'index.html'
      }

      if (Test-Path $Archivo -PathType Leaf) {
        $Ext = [System.IO.Path]::GetExtension($Archivo).ToLowerInvariant()
        $Tipo = if ($Mime.ContainsKey($Ext)) { $Mime[$Ext] } else { 'application/octet-stream' }
        $Bytes = [System.IO.File]::ReadAllBytes($Archivo)
        Enviar-Respuesta $Stream 200 'OK' $Tipo $Bytes
      } else {
        $msg = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
        Enviar-Respuesta $Stream 404 'Not Found' 'text/plain; charset=utf-8' $msg
      }
    } catch {
      # Ignorar conexiones interrumpidas por el navegador
    } finally {
      $Cliente.Close()
    }
  }
} finally {
  $Listener.Stop()
}
