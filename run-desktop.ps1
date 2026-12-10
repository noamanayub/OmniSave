$ErrorActionPreference = "Stop"

$rustBin = "C:\Program Files\Rust stable MSVC 1.100\bin"
$wingetLinks = "$env:LOCALAPPDATA\Microsoft\WinGet\Links"

if (Test-Path $rustBin) {
    $env:Path = "$rustBin;$env:Path"
}
if (Test-Path $wingetLinks) {
    $env:Path = "$wingetLinks;$env:Path"
}

Write-Host "Using Rust:" (rustc --version)
Write-Host "Using Cargo:" (cargo --version)
Write-Host "Launching OmniSave..."

Set-Location "d:\YT Video Downloader"
npm run dev
