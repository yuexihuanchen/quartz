import type { QuartzComponent } from "./types"
import { toString } from "hast-util-to-string"
import { Date, getDate } from "./Date"
import Search from "./Search"
import Darkmode from "./Darkmode"
import Content from "./pages/Content"
import { byDateAndAlphabetical } from "./PageList"
import { FullSlug, resolveRelative } from "../util/path"
import { isPublicNote, noteSection, sectionHref } from "../util/noteSections"

const SearchButton = Search()
const ThemeButton = Darkmode()
const Intro = Content()

export const HomeNav: QuartzComponent = (props) => {
  const { cfg, fileData, allFiles } = props
  const current = fileData.slug!
  const sections = new Map<string, string>()
  for (const page of allFiles) {
    if (!page.slug || !isPublicNote(page.slug)) continue
    const { path, title } = noteSection(page.slug)
    if (path && path !== "notes") sections.set(path, title)
  }

  return (
    <nav class="home-nav" aria-label="主导航">
      <a class="home-brand" href={resolveRelative(current, "index" as FullSlug)}>
        {cfg.pageTitle}
      </a>
      <div class="home-nav-links">
        {[...sections]
          .sort(([, a], [, b]) => a.localeCompare(b, "zh-CN"))
          .map(([path, title]) => (
            <a key={path} href={sectionHref(current, path)}>
              {title}
            </a>
          ))}
        <a href={sectionHref(current, "notes")}>全部笔记</a>
      </div>
      <div class="home-nav-tools">
        <SearchButton {...props} />
        <ThemeButton {...props} />
      </div>
    </nav>
  )
}

function excerpt(text: string) {
  const characters = Array.from(text.replace(/\s+/g, " ").trim())
  return characters.length > 130 ? characters.slice(0, 130).join("") + "…" : characters.join("")
}

export const HomeFeed: QuartzComponent = (props) => {
  const { cfg, fileData, allFiles } = props
  const current = fileData.slug!
  const recent = allFiles
    .filter((page) => page.slug && isPublicNote(page.slug))
    .sort(byDateAndAlphabetical(cfg))
    .slice(0, 10)

  return (
    <main class="home-feed">
      <Intro {...props} />
      <section aria-labelledby="home-recent-title">
        <h2 id="home-recent-title">最近更新</h2>
        {recent.map((page) => {
          const slug = page.slug!
          const title = page.frontmatter?.title ?? slug.split("/").at(-1)
          const date = getDate(cfg, page)
          const category = noteSection(slug)
          const link = resolveRelative(current, slug)
          const paragraphs = page.htmlAst?.children.filter(
            (node) => node.type === "element" && node.tagName === "p",
          )
          const summary = excerpt(
            page.frontmatter?.description ||
              paragraphs?.map((node) => toString(node)).join(" ") ||
              "",
          )
          return (
            <article class="home-entry" key={slug}>
              <h3>
                <a href={link}>{title}</a>
              </h3>
              <div class="home-entry-meta">
                {date && <Date date={date} locale={cfg.locale} />}
                <a href={sectionHref(current, category.path)}>{category.title}</a>
              </div>
              {summary && <p>{summary}</p>}
              <a href={link} class="home-read-more" aria-label={`阅读全文：${title}`}>
                阅读全文 <span aria-hidden="true">›</span>
              </a>
            </article>
          )
        })}
      </section>
    </main>
  )
}
