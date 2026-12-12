Add-Type -AssemblyName System.Drawing
$bitmap=[System.Drawing.Bitmap]::new(128,128)
$graphics=[System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode='AntiAlias'
$graphics.Clear([System.Drawing.Color]::FromArgb(15,21,29))
$brush=[System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(131,218,250))
foreach($y in 24,54,84){
 $end=if($y -eq 54){95}else{113}
 $graphics.FillPolygon($brush,[System.Drawing.Point[]]@(
 [System.Drawing.Point]::new(15,($y+21)),
 [System.Drawing.Point]::new(33,$y),
 [System.Drawing.Point]::new($end,$y),
 [System.Drawing.Point]::new(($end-18),($y+21))))
}
$memory=[System.IO.MemoryStream]::new()
$bitmap.Save($memory,[System.Drawing.Imaging.ImageFormat]::Png)
$writer=[System.IO.BinaryWriter]::new([System.IO.File]::Create((Join-Path $PWD 'ELY.ico')))
$writer.Write([byte[]](0,0,1,0,1,0,128,128,0,0,1,0,32,0))
$writer.Write([int]$memory.Length)
$writer.Write([int]22)
$writer.Write($memory.ToArray())
$writer.Dispose()
$graphics.Dispose()
$bitmap.Dispose()
$memory.Dispose()
$brush.Dispose()
