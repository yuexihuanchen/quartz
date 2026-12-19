import type { QuartzComponent, QuartzComponentProps } from "./types"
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

function collectSections(allFiles: QuartzComponentProps["allFiles"]) {
  const sections = new Map<string, { title: string; count: number }>()
  for (const page of allFiles) {
    if (!page.slug || !isPublicNote(page.slug)) continue
    const { path, title } = noteSection(page.slug)
    if (!path || path === "notes") continue
    const prev = sections.get(path)
    if (prev) {
      prev.count += 1
    } else {
      sections.set(path, { title, count: 1 })
    }
  }
  return [...sections.entries()].sort(([, a], [, b]) => {
    if (b.count !== a.count) return b.count - a.count
    return a.title.localeCompare(b.title, "zh-CN")
  })
}

export const HomeNav: QuartzComponent = (props) => {
  const { cfg, fileData, allFiles } = props
  const current = fileData.slug!
  const sections = collectSections(allFiles)

  return (
    <nav class="home-nav" aria-label="主导航">
      <a class="home-brand" href={resolveRelative(current, "index" as FullSlug)}>
        {cfg.pageTitle}
      </a>
      <div class="home-nav-links">
        {sections.map(([path, { title }]) => (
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
  return characters.length > 120 ? characters.slice(0, 120).join("") + "…" : characters.join("")
}

export const HomeFeed: QuartzComponent = (props) => {
  const { cfg, fileData, allFiles } = props
  const current = fileData.slug!
  const sections = collectSections(allFiles)
  const recent = allFiles
    .filter((page) => page.slug && isPublicNote(page.slug))
    .sort(byDateAndAlphabetical(cfg))
    .slice(0, 10)

  return (
    <main class="home-feed">
      <Intro {...props} />

      <section class="section-directory" aria-labelledby="section-directory-title">
        <h2 id="section-directory-title">栏目索引</h2>
        <div class="section-grid">
          {sections.map(([path, { title, count }]) => (
            <a class="section-row" key={path} href={sectionHref(current, path)}>
              <span class="section-name">{title}</span>
              <span class="section-count">{count}&nbsp;篇</span>
            </a>
          ))}
        </div>
      </section>

      <section class="recent-stream" aria-labelledby="home-recent-title">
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
              <div class="home-entry-meta">
                {date && <Date date={date} locale={cfg.locale} />}
                <a href={sectionHref(current, category.path)}>{category.title}</a>
              </div>
              <h3>
                <a href={link}>{title}</a>
              </h3>
              {summary && <p class="home-entry-excerpt">{summary}</p>}
              <a href={link} class="home-read-more" aria-label={`阅读全文：${title}`}>
                阅读全文 <span class="read-more-arrow" aria-hidden="true">→</span>
              </a>
            </article>
          )
        })}
      </section>
    </main>
  )
}
