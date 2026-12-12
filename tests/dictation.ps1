$ErrorActionPreference='Stop'
$env:ELY_VOICE_TEST='1'
New-Item -ItemType Directory -Force .test | Out-Null
npm run build
if($LASTEXITCODE){throw "Web build failed"}
dotnet build -p:SelfContained=true --no-restore -v:q
if($LASTEXITCODE){throw "Host build failed"}
$start=Get-Date
$proc=Start-Process -FilePath '.\bin\Debug\net10.0-windows10.0.19041.0\win-x64\E.L.Y.exe' -WorkingDirectory (Resolve-Path .test) -WindowStyle Hidden -PassThru
if(!$proc.WaitForExit(30000)){throw "Dictation test timeout"}
$result=Get-Item '.test\dictation-check.json'
if($result.LastWriteTime -lt $start){throw 'No current test result'}
$content=Get-Content $result -Raw
Write-Output $content
if($content -match 'failed'){throw 'Dictation check failed'}

