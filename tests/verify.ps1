$ErrorActionPreference='Stop'
$env:ELY_VERIFY='1'
New-Item -ItemType Directory -Force .test | Out-Null
node build.mjs
if($LASTEXITCODE){throw "Web build failed"}
dotnet build --no-restore -p:SelfContained=true -v:q
if($LASTEXITCODE){throw "Host build failed"}
$proc=Start-Process -FilePath '.\bin\Debug\net10.0-windows10.0.19041.0\win-x64\E.L.Y.exe' -WorkingDirectory (Resolve-Path .test) -WindowStyle Hidden -PassThru
if(!$proc.WaitForExit(140000)){throw "Host test timeout"}
Get-Content .test\report.json

