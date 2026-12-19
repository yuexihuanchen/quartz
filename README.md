# 我的数字花园

基于 [Quartz v4](https://github.com/jackyzha0/quartz/tree/v4) 搭建的个人知识库 / 数字花园。

- 🌐 线上站点：https://my-site-pink-iota.vercel.app
- 🔒 隐私与范围隔离：**仅发布** Obsidian 库内的 `D:\chd\data\Obsidian Vault\learning\Public\` 目录；`learning\` 下的其他所有目录（如 `project/`、`面题/`）默认纯本地私密，绝不同步。
- 🖼️ 资源白名单：脚本仅从 `Public\` 公开笔记实际引用到的文件名中复制 `learning\` 根目录直属图片到 `content/notes/assets/`，不会同步未被引用的私密截图，也不会递归扫描私密子目录。
- 🖐️ **纯手动发布**：已彻底移除 Windows 计划任务与 `obsidian-git` 自动推送，必须由你手动运行脚本才会更新线上站点。

## 用法

```powershell
# 预览将同步的笔记与引用图片（不修改任何文件，不构建不推送）
.\sync-notes.ps1 -DryRun

# 手动同步、构建，并在终端确认后提交、推送 GitHub 与部署 Vercel
.\sync-notes.ps1

# 跳过交互确认直接发布
.\sync-notes.ps1 -Yes
```

## 致谢

本站点由开源项目 [Quartz v4](https://quartz.jzhao.xyz/)（[jackyzha0/quartz](https://github.com/jackyzha0/quartz)）驱动，感谢原作者。本仓库仅用于个人内容发布，不替代上游项目。
