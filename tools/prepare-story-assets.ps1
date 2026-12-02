$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root=Split-Path $PSScriptRoot -Parent
$directory=Join-Path $root 'runtime-assets/story'
New-Item -ItemType Directory -Force -Path $directory | Out-Null
$characters=New-Object char[] 71
for($i=1;$i -le 10;$i++){$characters[$i]=[char](47+$i)}
$characters[11]=[char]0x00a5
for($i=12;$i -le 37;$i++){$characters[$i]=[char](65+$i-12)}
for($i=44;$i -le 69;$i++){$characters[$i]=[char](97+$i-44)}
$characters[38]='.'; $characters[39]=','; $characters[40]=[char]39
$characters[41]=[char]0x201c; $characters[42]=[char]0x201d; $characters[43]='?'; $characters[70]='!'
$bitmap=[Drawing.Bitmap]::new(1024,320,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics=[Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([Drawing.Color]::Transparent)
$family=[Drawing.FontFamily]::new('Comic Sans MS')
$format=[Drawing.StringFormat]::GenericTypographic.Clone()
$pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(255,97,48,14),2)
$pen.LineJoin=[Drawing.Drawing2D.LineJoin]::Round
try {
  $top=[single]1000;$bottom=[single]0;$widest=[single]0
  for($i=1;$i -lt $characters.Length;$i++){
    if([int]$characters[$i] -eq 0){continue}
    $measure=[Drawing.Drawing2D.GraphicsPath]::new()
    try{
      $measure.AddString([string]$characters[$i],$family,[int][Drawing.FontStyle]::Bold,52,[Drawing.PointF]::new(0,0),$format)
      $bounds=$measure.GetBounds();$top=[math]::Min($top,$bounds.Top);$bottom=[math]::Max($bottom,$bounds.Bottom);$widest=[math]::Max($widest,$bounds.Width)
    }finally{$measure.Dispose()}
  }
  $scale=[single][math]::Min(56/($bottom-$top),56/$widest)
  for($i=1;$i -lt $characters.Length;$i++){
    if([int]$characters[$i] -eq 0){continue}
    $x=($i%16)*64; $y=[math]::Floor($i/16)*64
    $shape=[Drawing.Drawing2D.GraphicsPath]::new()
    try {
      $shape.AddString([string]$characters[$i],$family,[int][Drawing.FontStyle]::Bold,52,[Drawing.PointF]::new(0,0),$format)
      $bounds=$shape.GetBounds()
      # Preserve the font baseline and punctuation placement; center horizontally.
      $matrix=[Drawing.Drawing2D.Matrix]::new($scale,0,0,$scale,
        [single]($x+(64-$bounds.Width*$scale)/2-$bounds.X*$scale),[single]($y+4-$top*$scale))
      $shape.Transform($matrix);$matrix.Dispose()
      $brush=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new($x,$y,64,64),[Drawing.Color]::FromArgb(255,255,247,190),[Drawing.Color]::FromArgb(255,240,164,30),90)
      try{$graphics.DrawPath($pen,$shape);$graphics.FillPath($brush,$shape)}finally{$brush.Dispose()}
    }finally{$shape.Dispose()}
  }
  $stream=[IO.MemoryStream]::new()
  try {
    $bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
    $dest=Join-Path $directory 'glyphs.png';$bytes=$stream.ToArray()
    if(!(Test-Path -LiteralPath $dest) -or [Convert]::ToBase64String([IO.File]::ReadAllBytes($dest)) -ne [Convert]::ToBase64String($bytes)){
      [IO.File]::WriteAllBytes($dest,$bytes)
    }
  }finally{$stream.Dispose()}
}finally{$pen.Dispose();$format.Dispose();$family.Dispose();$graphics.Dispose();$bitmap.Dispose()}
Write-Output 'Prepared HD opening-story glyph atlas.'
