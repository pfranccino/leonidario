# Recorta el póster oficial de Leonida a su marco y lo corta en teselas JPEG de 256 px.
# Uso: pwsh diseno/herramientas/teselar-poster.ps1 [-Origen ruta.jpg] [-Destino carpeta] [-Calidad 86]
#
# Marco de referencia fijo (D-07): el zoom 3 mide siempre 2611 x 3647 px, el tamaño del primer póster
# que se usó. Cada zoom z mide esa referencia por 2^(z-3). Así, con un póster más grande, los puntos
# no se mueven: solo aparecen niveles de zoom nativos extra (4, 5...) hasta donde alcance la resolución.
param(
  [string]$Origen = (Join-Path $PSScriptRoot '..\..\mapa\fuentes\Leonida_Map_Poster.jpg'),
  [string]$Destino = (Join-Path $PSScriptRoot '..\prototipo\teselas\v1'),
  [long]$Calidad = 86,
  [int]$AnchoReferencia = 2611,
  [int]$AltoReferencia = 3647
)
Add-Type -AssemblyName System.Drawing

$original = [System.Drawing.Image]::FromFile((Resolve-Path $Origen))
# La versión imprimible viene en CMYK; todo el proceso trabaja en RGB de 24 bits.
$src = New-Object System.Drawing.Bitmap -ArgumentList $original.Width, $original.Height, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$gc = [System.Drawing.Graphics]::FromImage($src); $gc.DrawImage($original, 0, 0, $original.Width, $original.Height); $gc.Dispose()
Write-Output ("Origen: {0} x {1} px, formato {2}" -f $original.Width, $original.Height, $original.PixelFormat)
$original.Dispose()

# Busca el borde del mapa azul desde el centro de cada lado; el póster tiene un margen blanco con la cuadrícula.
function Test-Azul($c) { $c.B -gt 150 -and $c.B -gt $c.R + 60 }
$medioY = [int]($src.Height / 2); $medioX = [int]($src.Width / 2)
$izq = 0; while (-not (Test-Azul $src.GetPixel($izq, $medioY))) { $izq++ }
$der = $src.Width - 1; while (-not (Test-Azul $src.GetPixel($der, $medioY))) { $der-- }
$arr = 0; while (-not (Test-Azul $src.GetPixel($medioX, $arr))) { $arr++ }
$aba = $src.Height - 1; while (-not (Test-Azul $src.GetPixel($medioX, $aba))) { $aba-- }
# Margen extra proporcional al tamaño (3 px en el póster de 2805 px) para no arrastrar la línea del marco.
$extra = [Math]::Max(3, [int][Math]::Round($src.Width * 3 / 2805))
$izq += $extra; $arr += $extra; $der -= $extra; $aba -= $extra
$anchoRecorte = $der - $izq + 1; $altoRecorte = $aba - $arr + 1
$oceano = $src.GetPixel($izq + [int]($anchoRecorte * 0.015), $arr + [int]($altoRecorte * 0.165))
Write-Output ("Recorte: x {0}..{1}, y {2}..{3} ({4} x {5}). Océano #{6:X2}{7:X2}{8:X2}" -f $izq, $der, $arr, $aba, $anchoRecorte, $altoRecorte, $oceano.R, $oceano.G, $oceano.B)

$recorte = $src.Clone((New-Object System.Drawing.Rectangle -ArgumentList $izq, $arr, $anchoRecorte, $altoRecorte), $src.PixelFormat)
$src.Dispose()

# Zoom nativo máximo: el último nivel que no hay que agrandar respecto del recorte.
$zoomNativo = 3 + [Math]::Max(0, [Math]::Floor([Math]::Log($anchoRecorte / $AnchoReferencia, 2)))
Write-Output "Zoom nativo máximo: $zoomNativo (en app.js: maxNativeZoom y maxZoom)"

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $Calidad

# Se genera en una carpeta nueva al lado del destino; la versión anterior se conserva hasta el final.
# Solo se acepta un destino llamado teselas o dentro de una carpeta teselas, para no tocar otra cosa por error.
$Destino = [System.IO.Path]::GetFullPath($Destino)
if ($Destino -notmatch '[\\/]teselas([\\/]|$)') { throw "El destino debe estar dentro de una carpeta 'teselas': $Destino" }
$Nuevo = "$Destino.nuevo"
if (Test-Path $Nuevo) { throw "Ya existe $Nuevo, quizá de una corrida que falló. Revísalo y bórralo a mano." }
$Final = $Destino
$Destino = $Nuevo
$total = 0
foreach ($z in 0..$zoomNativo) {
  $escala = [Math]::Pow(2, $z - 3)
  $anchoZ = [int][Math]::Round($AnchoReferencia * $escala)
  $altoZ = [int][Math]::Round($AltoReferencia * $escala)
  $nivel = New-Object System.Drawing.Bitmap -ArgumentList $anchoZ, $altoZ
  $g = [System.Drawing.Graphics]::FromImage($nivel)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($recorte, 0, 0, $anchoZ, $altoZ); $g.Dispose()
  $nx = [Math]::Ceiling($anchoZ / 256); $ny = [Math]::Ceiling($altoZ / 256)
  for ($x = 0; $x -lt $nx; $x++) {
    $carpeta = Join-Path $Destino "$z\$x"
    New-Item -ItemType Directory -Force $carpeta | Out-Null
    for ($y = 0; $y -lt $ny; $y++) {
      $t = New-Object System.Drawing.Bitmap -ArgumentList 256, 256
      $tg = [System.Drawing.Graphics]::FromImage($t)
      $tg.Clear($oceano) # los bordes se rellenan con el color del mar
      $tg.DrawImage($nivel, (New-Object System.Drawing.Rectangle -ArgumentList 0, 0, 256, 256), (New-Object System.Drawing.Rectangle -ArgumentList ($x * 256), ($y * 256), 256, 256), [System.Drawing.GraphicsUnit]::Pixel)
      $tg.Dispose()
      $t.Save((Join-Path $carpeta "$y.jpg"), $codec, $params); $t.Dispose(); $total++
    }
  }
  Write-Output "Zoom ${z}: $anchoZ x $altoZ px, $nx x $ny teselas"
  $nivel.Dispose()
}
$recorte.Dispose()
# Todo salió bien: la versión anterior pasa a .anterior (se reemplaza la de una corrida previa) y la nueva toma su lugar.
if (Test-Path $Final) {
  $Anterior = "$Final.anterior"
  if (Test-Path $Anterior) { Remove-Item $Anterior -Recurse -Force }
  Move-Item $Final $Anterior
  Write-Output "Versión anterior guardada en $Anterior"
}
Move-Item $Destino $Final
Write-Output "Total: $total teselas en $Final"
