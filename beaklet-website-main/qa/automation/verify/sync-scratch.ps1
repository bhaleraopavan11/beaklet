# Copies the current sources into the scratch verification folder (see qa/README.md) so lint, build and
# tests run against exactly what is in the project. Dependencies stay in the parent folder.
$project = Resolve-Path (Join-Path $PSScriptRoot '..\..\..')
$app = Join-Path $env:TEMP 'beaklet-verify\app'
robocopy $project $app /MIR /XD node_modules .git logs dist /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "copy failed: $LASTEXITCODE" }
"synced to $app"
