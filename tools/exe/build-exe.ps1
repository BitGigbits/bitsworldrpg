# Monta dist\Bits_World_RPG.exe a partir do HTML compilado.
# Uso (na pasta do projeto):  powershell -ExecutionPolicy Bypass -File tools\exe\build-exe.ps1
# Opcional: -SkipBuild para nao rodar "node build.mjs" antes.
param([switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $root

if (-not $SkipBuild) {
  node build.mjs | Out-Host
  if ($LASTEXITCODE -ne 0) { throw 'node build.mjs falhou' }
}
$html = Join-Path $root 'Bits_World_RPG_Atualizado.html'
if (-not (Test-Path $html)) { throw 'HTML compilado nao encontrado: rode node build.mjs' }

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw 'csc.exe (.NET Framework 4) nao encontrado' }

# Icone: gerado uma vez (livro dourado sobre fundo escuro), em varios tamanhos dentro de um .ico com PNGs
$ico = Join-Path $PSScriptRoot 'app.ico'
if (-not (Test-Path $ico)) {
  Add-Type -AssemblyName System.Drawing
  $sizes = 16, 24, 32, 48, 64, 128, 256
  $pngs = @()
  foreach ($s in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap $s, $s
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.Clear([System.Drawing.Color]::Transparent)
    $r = [Math]::Max(2, [int]($s * 0.18))
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $w = $s - 1
    $path.AddArc(0, 0, $r * 2, $r * 2, 180, 90); $path.AddArc($w - $r * 2, 0, $r * 2, $r * 2, 270, 90)
    $path.AddArc($w - $r * 2, $w - $r * 2, $r * 2, $r * 2, 0, 90); $path.AddArc(0, $w - $r * 2, $r * 2, $r * 2, 90, 90)
    $path.CloseFigure()
    $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point 0, $s), ([System.Drawing.Color]::FromArgb(255, 20, 34, 61)), ([System.Drawing.Color]::FromArgb(255, 6, 10, 20))
    $g.FillPath($bg, $path)
    $gold = [System.Drawing.Color]::FromArgb(255, 212, 175, 55)
    $pen = New-Object System.Drawing.Pen $gold, ([Math]::Max(1, $s / 24))
    $g.DrawPath($pen, $path)
    # livro aberto
    $m = $s * 0.2; $top = $s * 0.28; $bot = $s * 0.74; $mid = $s / 2
    $pages = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 243, 212, 116))
    $left = [System.Drawing.PointF[]]@((New-Object System.Drawing.PointF $m, $top), (New-Object System.Drawing.PointF ($mid - $s * 0.02), ($top + $s * 0.05)), (New-Object System.Drawing.PointF ($mid - $s * 0.02), $bot), (New-Object System.Drawing.PointF $m, ($bot - $s * 0.05)))
    $right = [System.Drawing.PointF[]]@((New-Object System.Drawing.PointF ($s - $m), $top), (New-Object System.Drawing.PointF ($mid + $s * 0.02), ($top + $s * 0.05)), (New-Object System.Drawing.PointF ($mid + $s * 0.02), $bot), (New-Object System.Drawing.PointF ($s - $m), ($bot - $s * 0.05)))
    $g.FillPolygon($pages, $left); $g.FillPolygon($pages, $right)
    if ($s -ge 32) {
      $ink = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(200, 140, 109, 31)), ([Math]::Max(1, $s / 64))
      for ($k = 1; $k -le 3; $k++) {
        $y = $top + $s * 0.08 * $k + $s * 0.04
        $g.DrawLine($ink, $m + $s * 0.05, $y, $mid - $s * 0.07, $y + $s * 0.02)
        $g.DrawLine($ink, $s - $m - $s * 0.05, $y, $mid + $s * 0.07, $y + $s * 0.02)
      }
    }
    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngs += , $ms.ToArray()
    $bmp.Dispose()
  }
  $out = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter $out
  $bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
  $offset = 6 + 16 * $sizes.Count
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]; $d = $pngs[$i]
    $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s }))); $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
    $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([UInt16]1); $bw.Write([UInt16]32)
    $bw.Write([UInt32]$d.Length); $bw.Write([UInt32]$offset)
    $offset += $d.Length
  }
  foreach ($d in $pngs) { $bw.Write($d) }
  $bw.Flush()
  [System.IO.File]::WriteAllBytes($ico, $out.ToArray())
  Write-Host "Icone criado: $ico"
}

$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
$exe = Join-Path $dist 'Bits_World_RPG.exe'
$src = Join-Path $PSScriptRoot 'Launcher.cs'
& $csc /nologo /target:winexe /optimize+ /codepage:65001 "/win32icon:$ico" "/resource:$html,BitsWorldRPG.html" /r:System.Windows.Forms.dll "/out:$exe" $src
if ($LASTEXITCODE -ne 0) { throw 'csc falhou' }
$kb = [Math]::Round((Get-Item $exe).Length / 1KB)
Write-Host "Pronto: $exe ($kb KB)"
