param([Parameter(Mandatory)][string]$OutputRoot)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath $OutputRoot).Path
$renderer = Join-Path $root "sky.exe"
& rustc -O (Join-Path $PSScriptRoot "sky.rs") -o $renderer
if ($LASTEXITCODE) { throw "Unable to build sky renderer" }
foreach ($scene in "advent", "orbit") {
    $source = Join-Path $root "$scene.rgb"
    & $renderer $scene $source
    if ($LASTEXITCODE) { throw "Unable to render $scene" }
    foreach ($width in 2400, 1200) {
        $asset = Join-Path $PSScriptRoot "../public/$scene-$width.webp"
        ffmpeg -loglevel error -y -f rawvideo -vcodec rawvideo -s 3200x1800 -pix_fmt rgb24 -i $source -vf "scale=${width}:-2:flags=lanczos" -frames:v 1 -c:v libwebp -quality 89 $asset
        if ($LASTEXITCODE) { throw "Unable to encode $asset" }
    }
}
