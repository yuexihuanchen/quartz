param(
    [switch]$DryRun,
    [switch]$Yes,
    [switch]$SyncOnly
)

# Obsidian Public 公开区 -> Quartz content\notes 手动同步 + 仅引用图片复制 + 构建 + 提交 + 推送 + Vercel 部署
# 唯一公开源: D:\chd\data\Obsidian Vault\learning\Public
# 图片来源:   仅从公开笔记实际引用的文件名中，查找 D:\chd\data\Obsidian Vault\learning 根目录直属文件（绝不递归扫描私密子目录）
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$VaultRoot    = 'D:\chd\data\Obsidian Vault\learning'
$PublicSrc    = Join-Path $VaultRoot 'Public'
$Quartz       = 'D:\workpace\quartz\my-site'
$Target       = Join-Path $Quartz 'content\notes'
$AssetsTarget = Join-Path $Target 'assets'
$Branch       = 'v4'

# 1. 严格校验路径（Public 不存在时直接报错中止，绝不自动创建空目录误清空线上站点）
if (-not (Test-Path -LiteralPath $PublicSrc -PathType Container)) {
    Write-Error "公开笔记目录不存在，已中止同步: $PublicSrc"
    exit 1
}
if (-not (Test-Path -LiteralPath (Join-Path $Quartz 'quartz.config.ts') -PathType Leaf)) {
    Write-Error "Quartz 仓库不存在: $Quartz"
    exit 1
}

# 2. 扫描公开区所有 Markdown 文件并提取引用的本地资源（白名单机制，避免根目录私密截图泄露）
$publicNotes = @(Get-ChildItem -LiteralPath $PublicSrc -Recurse -Filter '*.md' -File)
$neededAssets = [ordered]@{}
$missingAssets = New-Object System.Collections.Generic.List[string]
$seenRefs = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)

$obsidianEmbedRegex = [regex]'!\[\[([^\]\|#]+)'
$obsidianAssetLinkRegex = [regex]'(?i)\[\[([^\]\|#]+\.(?:png|jpe?g|gif|webp|svg|pdf|bmp|avif))'
$markdownImageRegex = [regex]'!\[[^\]]*\]\(([^)]+)\)'

foreach ($note in $publicNotes) {
    $text = Get-Content -LiteralPath $note.FullName -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
    if (-not $text) { continue }

    $refs = New-Object System.Collections.Generic.List[string]

    foreach ($m in $obsidianEmbedRegex.Matches($text)) {
        $refs.Add($m.Groups[1].Value.Trim())
    }
    foreach ($m in $obsidianAssetLinkRegex.Matches($text)) {
        $refs.Add($m.Groups[1].Value.Trim())
    }
    foreach ($m in $markdownImageRegex.Matches($text)) {
        $raw = $m.Groups[1].Value.Trim()
        if ($raw -match '^(?i)(https?:|data:|mailto:|#)') { continue }
        if ($raw.StartsWith('<')) {
            $endIdx = $raw.IndexOf('>')
            if ($endIdx -gt 1) {
                $raw = $raw.Substring(1, $endIdx - 1).Trim()
            }
        } else {
            # 去掉 Markdown 图片可选 title（例如 path/to/img.png "title"）
            $raw = ($raw -split '\s+(?=["''])', 2)[0].Trim()
        }
        if (-not $raw -or $raw -match '^(?i)(https?:|data:)') { continue }
        try {
            $raw = [Uri]::UnescapeDataString($raw)
        } catch {
            # 保留原值
        }
        $refs.Add($raw)
    }

    foreach ($ref in $refs) {
        if (-not $ref) { continue }
        $normalizedRef = $ref -replace '/', '\'
        if (-not $seenRefs.Add("$($note.FullName)|$normalizedRef")) { continue }

        # 如果资源本身就在 Public 目录内（相对笔记路径或相对 Public 根路径），则已由 robocopy 镜像，跳过
        $candidateInNoteDir = $null
        $candidateInPublic = $null
        try {
            $candidateInNoteDir = [System.IO.Path]::GetFullPath((Join-Path $note.DirectoryName $normalizedRef))
            $candidateInPublic  = [System.IO.Path]::GetFullPath((Join-Path $PublicSrc $normalizedRef))
        } catch {
            # 无效路径字符时回退到文件名匹配
        }
        $publicPrefix = ([System.IO.Path]::GetFullPath($PublicSrc).TrimEnd('\') + '\')
        if (
            ($candidateInNoteDir -and $candidateInNoteDir.StartsWith($publicPrefix, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $candidateInNoteDir -PathType Leaf)) -or
            ($candidateInPublic  -and $candidateInPublic.StartsWith($publicPrefix, [System.StringComparison]::OrdinalIgnoreCase)  -and (Test-Path -LiteralPath $candidateInPublic -PathType Leaf))
        ) {
            continue
        }

        # 否则仅检查 $VaultRoot 根目录直属文件（绝不递归扫描 project/、面题/ 等私密子目录）
        $fileName = [System.IO.Path]::GetFileName($normalizedRef)
        if (-not $fileName) { continue }
        $rootCandidate = Join-Path $VaultRoot $fileName
        if (Test-Path -LiteralPath $rootCandidate -PathType Leaf) {
            if (-not $neededAssets.Contains($fileName)) {
                $neededAssets[$fileName] = $rootCandidate
            }
        } else {
            # 仅对带扩展名的资源引用报告缺失，避免将普通笔记 wikilink 误报为缺失图片
            if ($fileName -match '\.(?i)(png|jpe?g|gif|webp|svg|pdf|bmp|avif)$') {
                $missingAssets.Add("$($note.Name) -> $ref")
            }
        }
    }
}

# 3. DryRun 预览模式：不修改任何文件
if ($DryRun) {
    Write-Host "[dry-run] 公开源目录: $PublicSrc"
    Write-Host "[dry-run] 将同步 Markdown 笔记数: $($publicNotes.Count)"
    Write-Host "[dry-run] 将同步引用资源数: $($neededAssets.Count)"
    if ($neededAssets.Count -gt 0) {
        Write-Host "[dry-run] 引用资源清单:"
        $neededAssets.Keys | Sort-Object | ForEach-Object { Write-Host "  $_" }
    }
    if ($missingAssets.Count -gt 0) {
        Write-Host "`n[警告] 未在 Public 或 Vault 根目录找到的引用资源:"
        $missingAssets | Sort-Object -Unique | ForEach-Object { Write-Host "  $_" }
    }
    Write-Host "`n[dry-run] 已完成预览，未修改 content/notes，未执行构建、提交、推送或部署。"
    exit 0
}

# 4. 执行镜像同步（/XD assets 保护仅引用资源目录；同时会自动清除旧的 content\notes\learning 目录）
if (-not (Test-Path -LiteralPath $Target)) {
    New-Item -ItemType Directory -Path $Target -Force | Out-Null
}
$rob = robocopy $PublicSrc $Target /MIR `
    /XD ".obsidian" ".git" ".trash" ".sync" ".cache" "node_modules" "assets" `
    /XF ".DS_Store" "Thumbs.db" "desktop.ini" "ehthumbs.db" '$RECYCLE.BIN' `
    /R:1 /W:1 /NP /ndl
$rc = $LASTEXITCODE
if ($rc -ge 8) {
    Write-Error "robocopy 同步失败 ($PublicSrc -> $Target, code=$rc)"
    exit 1
}
Write-Host "`n[robocopy 摘要] $PublicSrc -> $Target"
$rob | Select-String -Pattern '^\s*(Dirs|Files|Bytes):' | ForEach-Object { $_.Line }

# 5. 同步被公开笔记引用到的资源到 content\notes\assets，并清理不再被引用的旧文件
if (-not (Test-Path -LiteralPath $AssetsTarget)) {
    New-Item -ItemType Directory -Path $AssetsTarget -Force | Out-Null
}
$copiedCount = 0
foreach ($entry in $neededAssets.GetEnumerator()) {
    $srcItem = Get-Item -LiteralPath $entry.Value
    $dstPath = Join-Path $AssetsTarget $entry.Key
    $needCopy = $true
    if (Test-Path -LiteralPath $dstPath -PathType Leaf) {
        $dstItem = Get-Item -LiteralPath $dstPath
        if ($dstItem.Length -eq $srcItem.Length -and $dstItem.LastWriteTimeUtc -eq $srcItem.LastWriteTimeUtc) {
            $needCopy = $false
        }
    }
    if ($needCopy) {
        Copy-Item -LiteralPath $entry.Value -Destination $dstPath -Force
        $copiedCount++
    }
}
$removedCount = 0
Get-ChildItem -LiteralPath $AssetsTarget -File -ErrorAction SilentlyContinue | ForEach-Object {
    if (-not $neededAssets.Contains($_.Name)) {
        Remove-Item -LiteralPath $_.FullName -Force
        $removedCount++
    }
}

Write-Host "`n[sync 摘要] Markdown 笔记: $($publicNotes.Count) 篇 | 引用资源: $($neededAssets.Count) 个（新增/更新 $copiedCount，清理 $removedCount）"
if ($missingAssets.Count -gt 0) {
    Write-Host "[警告] 未找到的引用资源:"
    $missingAssets | Sort-Object -Unique | ForEach-Object { Write-Host "  $_" }
}

# 6. 检查变更、构建并（按需）提交推送部署
Push-Location $Quartz
try {
    $statusLines = @(git status --porcelain)
    if ($statusLines.Count -gt 0) {
        Write-Host "`n[git status]"
        $statusLines | ForEach-Object { Write-Host "  $_" }
    } else {
        Write-Host "`n[git status] 无变更"
    }

    if ($SyncOnly) {
        Write-Host "`n[build] npx quartz build"
        npx quartz build
        if ($LASTEXITCODE -ne 0) {
            Write-Error "构建失败，已中止。"
            exit 1
        }
        Write-Host "`n[sync-only] 已完成本地同步与构建，未执行 git commit/push 或 Vercel 部署。"
        exit 0
    }

    $changes = @(git status --porcelain -- "content/notes" "sync-notes.ps1" "scripts" "quartz" "README.md" "quartz.config.ts" ".gitignore")
    if ($changes.Count -eq 0) {
        Write-Host "`n[sync] 无变化，直接退出。"
        exit 0
    }

    Write-Host "`n[build] npx quartz build"
    npx quartz build
    if ($LASTEXITCODE -ne 0) {
        Write-Error "构建失败，已中止 commit/push。本地文件未受影响。"
        exit 1
    }

    if (-not $Yes) {
        $confirm = Read-Host "确认提交到 GitHub 并部署到 Vercel 生产环境？输入 y 确认"
        if ($confirm -notin @('y', 'Y')) {
            Write-Host "[cancel] 已取消提交、推送与部署。本地 content/notes 与 public/ 已更新。"
            exit 0
        }
    }

    git add -A -- "content/notes" "sync-notes.ps1" "scripts" "README.md" "quartz/util/noteSections.ts" "quartz.config.ts" ".gitignore"
    git commit -m "chore: sync public Obsidian notes" | Out-String | Write-Host
    if ($LASTEXITCODE -ne 0) {
        Write-Error "commit 失败"
        exit 1
    }

    git push origin $Branch
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "push 失败（多为 GitHub 授权问题），本地提交已完成。"
        exit 1
    }
    Write-Host "`n[sync] 已同步、构建、提交并推送到 origin/$Branch"

    if (-not $env:HTTPS_PROXY) {
        $inetSettings = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' -ErrorAction SilentlyContinue
        if ($inetSettings -and $inetSettings.ProxyEnable -eq 1 -and $inetSettings.ProxyServer) {
            $sysProxy = [string]$inetSettings.ProxyServer
            if ($sysProxy -notmatch '^https?://') { $sysProxy = "http://$sysProxy" }
            $env:HTTP_PROXY = $sysProxy
            $env:HTTPS_PROXY = $sysProxy
            $env:NODE_USE_ENV_PROXY = '1'
            Write-Host "[deploy] 已继承 Windows 系统代理: $sysProxy"
        }
    }

    Write-Host "`n[deploy] npx --yes vercel deploy --prod --yes"
    npx --yes vercel deploy --prod --yes
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "Vercel 部署失败（不影响 GitHub 推送）。可手动重试: npx vercel deploy --prod --yes"
    } else {
        Write-Host "[deploy] Vercel 生产环境已更新: https://my-site-pink-iota.vercel.app"
    }
} finally {
    Pop-Location
}
