import { FullSlug, resolveRelative } from "./path"

const names = new Map([
  ["cpp", "C++"],
  ["springbootLearning", "Spring Boot"],
  ["aiAgent", "AI Agent"],
  ["redis", "Redis"],
  ["网安learning", "网络安全"],
])

export function isPublicNote(slug: FullSlug) {
  return slug !== "index" && !slug.endsWith("/index") && !slug.startsWith("tags/")
}

export function noteSection(slug: FullSlug) {
  const folders = slug.split("/").slice(0, -1)
  const sectionDepth = folders[0] === "notes" ? (folders[1] === "learning" ? 3 : 2) : 1
  const path = folders.slice(0, sectionDepth).join("/")
  const name = path.split("/").at(-1) ?? ""
  const title =
    names.get(name) ??
    (name === "notes" || name === "learning" || !name ? "其他笔记" : name.replaceAll("-", " "))
  return { path, title }
}

export function sectionHref(current: FullSlug, path: string) {
  return path
    ? resolveRelative(current, `${path}/index` as FullSlug)
    : resolveRelative(current, "index" as FullSlug)
}
