param([string]$Directory = "$PSScriptRoot\portable")
$ErrorActionPreference='Stop'
$exe=(Get-Item -LiteralPath (Join-Path $Directory 'E.L.Y.exe')).FullName
$icon=(Get-Item -LiteralPath (Join-Path $Directory 'E.L.Y Browser.exe')).FullName+',0'
function Set-ElyBrowserValue([string]$Key,[string]$Name,[string]$Value){
    $reg=[Microsoft.Win32.Registry]::CurrentUser.CreateSubKey($Key)
    try{$reg.SetValue($Name,$Value,[Microsoft.Win32.RegistryValueKind]::String)}
    finally{$reg.Dispose()}
}
$client='Software\Clients\StartMenuInternet\ELYBrowser'
$cap="$client\Capabilities"
$prog='Software\Classes\ELYBrowser.URL'
$command='"'+$exe+'" --browser'
Set-ElyBrowserValue $prog '' 'E.L.Y Browser web link'
Set-ElyBrowserValue $prog 'URL Protocol' ''
Set-ElyBrowserValue "$prog\DefaultIcon" '' $icon
Set-ElyBrowserValue "$prog\shell\open\command" '' ($command+' "%1"')
Set-ElyBrowserValue "$prog\Application" 'ApplicationName' 'E.L.Y Browser'
Set-ElyBrowserValue "$prog\Application" 'ApplicationIcon' $icon
Set-ElyBrowserValue $client '' 'E.L.Y Browser'
Set-ElyBrowserValue "$client\DefaultIcon" '' $icon
Set-ElyBrowserValue "$client\shell\open\command" '' $command
Set-ElyBrowserValue $cap 'ApplicationName' 'E.L.Y Browser'
Set-ElyBrowserValue $cap 'ApplicationDescription' 'Open web links in E.L.Y Browser.'
Set-ElyBrowserValue $cap 'ApplicationIcon' $icon
foreach($scheme in 'http','https'){Set-ElyBrowserValue "$cap\URLAssociations" $scheme 'ELYBrowser.URL'}
Set-ElyBrowserValue 'Software\RegisteredApplications' 'ELYBrowser' $cap
