# Crops the official Leonida poster to its frame and cuts it into 256 px JPEG tiles.
# Usage: pwsh design/tools/tile-poster.ps1 [-SourcePath poster.jpg] [-DestinationPath folder] [-Quality 86]
#
# Fixed reference frame (D-07): zoom 3 always measures 2611 x 3647 px, the size of the first poster used. Each zoom z
# measures that reference times 2^(z-3). That way, with a larger poster, the points do not move: only extra native
# zoom levels (4, 5...) appear, as far as the resolution goes.
param(
  [string]$SourcePath = (Join-Path $PSScriptRoot '..\..\map\fuentes\Leonida_Map_Poster.jpg'),
  [string]$DestinationPath = (Join-Path $PSScriptRoot '..\..\map\teselas-poster\v1'),
  [long]$Quality = 86,
  [int]$ReferenceWidth = 2611,
  [int]$ReferenceHeight = 3647
)
Add-Type -AssemblyName System.Drawing

$TileSize = 256

$originalImage = [System.Drawing.Image]::FromFile((Resolve-Path $SourcePath))
# The printable version comes in CMYK; the whole process works in 24-bit RGB.
$sourceBitmap = New-Object System.Drawing.Bitmap -ArgumentList $originalImage.Width, $originalImage.Height, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$sourceGraphics = [System.Drawing.Graphics]::FromImage($sourceBitmap)
$sourceGraphics.DrawImage($originalImage, 0, 0, $originalImage.Width, $originalImage.Height)
$sourceGraphics.Dispose()
Write-Output ("Origen: {0} x {1} px, formato {2}" -f $originalImage.Width, $originalImage.Height, $originalImage.PixelFormat)
$originalImage.Dispose()

# Finds the edge of the blue map from the middle of each side; the poster has a white margin with the grid.
function Test-IsMapBlue($color) { $color.B -gt 150 -and $color.B -gt $color.R + 60 }
$middleY = [int]($sourceBitmap.Height / 2); $middleX = [int]($sourceBitmap.Width / 2)
$cropLeft = 0; while (-not (Test-IsMapBlue $sourceBitmap.GetPixel($cropLeft, $middleY))) { $cropLeft++ }
$cropRight = $sourceBitmap.Width - 1; while (-not (Test-IsMapBlue $sourceBitmap.GetPixel($cropRight, $middleY))) { $cropRight-- }
$cropTop = 0; while (-not (Test-IsMapBlue $sourceBitmap.GetPixel($middleX, $cropTop))) { $cropTop++ }
$cropBottom = $sourceBitmap.Height - 1; while (-not (Test-IsMapBlue $sourceBitmap.GetPixel($middleX, $cropBottom))) { $cropBottom-- }
# Extra margin proportional to the size (3 px on the 2805 px poster) so the frame line is not dragged in.
$extraMargin = [Math]::Max(3, [int][Math]::Round($sourceBitmap.Width * 3 / 2805))
$cropLeft += $extraMargin; $cropTop += $extraMargin; $cropRight -= $extraMargin; $cropBottom -= $extraMargin
$cropWidth = $cropRight - $cropLeft + 1; $cropHeight = $cropBottom - $cropTop + 1
$oceanColor = $sourceBitmap.GetPixel($cropLeft + [int]($cropWidth * 0.015), $cropTop + [int]($cropHeight * 0.165))
Write-Output ("Recorte: x {0}..{1}, y {2}..{3} ({4} x {5}). Océano #{6:X2}{7:X2}{8:X2}" -f $cropLeft, $cropRight, $cropTop, $cropBottom, $cropWidth, $cropHeight, $oceanColor.R, $oceanColor.G, $oceanColor.B)

$croppedPoster = $sourceBitmap.Clone((New-Object System.Drawing.Rectangle -ArgumentList $cropLeft, $cropTop, $cropWidth, $cropHeight), $sourceBitmap.PixelFormat)
$sourceBitmap.Dispose()

# Maximum native zoom: the last level that does not need enlarging relative to the crop.
$maxNativeZoom = 3 + [Math]::Max(0, [Math]::Floor([Math]::Log($cropWidth / $ReferenceWidth, 2)))
Write-Output "Zoom nativo máximo: $maxNativeZoom (maxNativeZoom y maxZoom de la capa de teselas)"

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encoderParameters = New-Object System.Drawing.Imaging.EncoderParameters 1
$encoderParameters.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $Quality

# Tiles are generated in a new folder next to the destination; the previous version is kept until the end.
# Only a destination inside a folder whose name starts with "teselas" is accepted, so nothing else is touched by
# mistake (those folders are also in .gitignore).
$finalPath = [System.IO.Path]::GetFullPath($DestinationPath)
if ($finalPath -notmatch '[\\/]teselas[^\\/]*([\\/]|$)') { throw "El destino debe estar dentro de una carpeta 'teselas…': $finalPath" }
$stagingPath = "$finalPath.nuevo"
if (Test-Path $stagingPath) { throw "Ya existe $stagingPath, quizá de una corrida que falló. Revísalo y bórralo a mano." }
$tileCount = 0
foreach ($zoom in 0..$maxNativeZoom) {
  $scale = [Math]::Pow(2, $zoom - 3)
  $levelWidth = [int][Math]::Round($ReferenceWidth * $scale)
  $levelHeight = [int][Math]::Round($ReferenceHeight * $scale)
  $levelBitmap = New-Object System.Drawing.Bitmap -ArgumentList $levelWidth, $levelHeight
  $levelGraphics = [System.Drawing.Graphics]::FromImage($levelBitmap)
  $levelGraphics.InterpolationMode = 'HighQualityBicubic'; $levelGraphics.PixelOffsetMode = 'HighQuality'
  $levelGraphics.DrawImage($croppedPoster, 0, 0, $levelWidth, $levelHeight); $levelGraphics.Dispose()
  $columnCount = [Math]::Ceiling($levelWidth / $TileSize); $rowCount = [Math]::Ceiling($levelHeight / $TileSize)
  for ($column = 0; $column -lt $columnCount; $column++) {
    $columnFolder = Join-Path $stagingPath "$zoom\$column"
    New-Item -ItemType Directory -Force $columnFolder | Out-Null
    for ($row = 0; $row -lt $rowCount; $row++) {
      $tileBitmap = New-Object System.Drawing.Bitmap -ArgumentList $TileSize, $TileSize
      $tileGraphics = [System.Drawing.Graphics]::FromImage($tileBitmap)
      $tileGraphics.Clear($oceanColor) # edges are filled with the sea colour
      $targetRectangle = New-Object System.Drawing.Rectangle -ArgumentList 0, 0, $TileSize, $TileSize
      $sourceRectangle = New-Object System.Drawing.Rectangle -ArgumentList ($column * $TileSize), ($row * $TileSize), $TileSize, $TileSize
      $tileGraphics.DrawImage($levelBitmap, $targetRectangle, $sourceRectangle, [System.Drawing.GraphicsUnit]::Pixel)
      $tileGraphics.Dispose()
      $tileBitmap.Save((Join-Path $columnFolder "$row.jpg"), $jpegCodec, $encoderParameters); $tileBitmap.Dispose(); $tileCount++
    }
  }
  Write-Output "Zoom ${zoom}: $levelWidth x $levelHeight px, $columnCount x $rowCount teselas"
  $levelBitmap.Dispose()
}
$croppedPoster.Dispose()
# Everything went well: the previous version moves to .anterior (replacing one from an earlier run) and the new one
# takes its place.
if (Test-Path $finalPath) {
  $previousPath = "$finalPath.anterior"
  if (Test-Path $previousPath) { Remove-Item $previousPath -Recurse -Force }
  Move-Item $finalPath $previousPath
  Write-Output "Versión anterior guardada en $previousPath"
}
Move-Item $stagingPath $finalPath
Write-Output "Total: $tileCount teselas en $finalPath"
