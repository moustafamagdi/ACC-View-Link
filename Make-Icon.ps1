$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$out=Join-Path $PSScriptRoot 'source\Icons'
New-Item -ItemType Directory -Force $out | Out-Null
foreach($size in @(16,32,64,128,256)) {
 $bmp=[Drawing.Bitmap]::new($size,$size)
 $g=[Drawing.Graphics]::FromImage($bmp);$g.SmoothingMode='AntiAlias';$g.ScaleTransform($size/64.0,$size/64.0)
 function Poly($coords,$fill,$stroke='#17466B',$width=2) {
  $pts=for($i=0;$i -lt $coords.Count;$i+=2){[Drawing.PointF]::new($coords[$i],$coords[$i+1])}
  $brush=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($fill));$pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml($stroke),$width)
  $g.FillPolygon($brush,[Drawing.PointF[]]$pts);if($width -gt 0){$g.DrawPolygon($pen,[Drawing.PointF[]]$pts)};$pen.Dispose();$brush.Dispose()
 }
 Poly @(17,25,32,17,47,25,32,33) '#C0EDFC'
 Poly @(17,25,32,33,32,49,17,41) '#4AB8E8'
 Poly @(32,33,47,25,47,41,32,49) '#1889C8'
 Poly @(6,11,45,11,45,5,59,15,45,25,45,19,6,19) '#008E9B' '#005B68' 1.5
 Poly @(58,48,19,48,19,42,5,52,19,62,19,56,58,56) '#ED8A13' '#A9620D' 1.5
 $bmp.Save((Join-Path $out "acclink$size.png"),[Drawing.Imaging.ImageFormat]::Png)
 $g.Dispose();$bmp.Dispose()
}
@'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="#17466b" stroke-width="2" stroke-linejoin="round"><path d="M17 25 32 17 47 25 32 33Z" fill="#c0edfc"/><path d="M17 25 32 33 32 49 17 41Z" fill="#4ab8e8"/><path d="M32 33 47 25 47 41 32 49Z" fill="#1889c8"/></g><path d="M6 11H45V5L59 15 45 25V19H6Z" fill="#008e9b" stroke="#005b68" stroke-width="1.5"/><path d="M58 48H19V42L5 52 19 62V56H58Z" fill="#ed8a13" stroke="#a9620d" stroke-width="1.5"/></svg>
'@ | Set-Content -LiteralPath (Join-Path $out 'acclink.svg') -Encoding utf8
