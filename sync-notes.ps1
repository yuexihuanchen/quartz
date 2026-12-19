param(
    [switch]$DryRun,
    [switch]$Yes,
    [switch]$SyncOnly
)
# 手动入口：Obsidian learning\Public -> content\notes -> build -> commit -> push -> vercel deploy
& (Join-Path $PSScriptRoot 'scripts\sync-obsidian.ps1') -DryRun:$DryRun -Yes:$Yes -SyncOnly:$SyncOnly
exit $LASTEXITCODE
