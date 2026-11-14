import type { QuartzComponent, QuartzComponentConstructor } from "./types"
// @ts-ignore
import script from "./scripts/graph.inline"
import style from "./styles/graph.scss"
import { sectionHref } from "../util/noteSections"

const Graph: QuartzComponent = ({ fileData }) => {
  const current = fileData.slug!
  const allNotes = sectionHref(current, "notes")
  return (
    <section class="graph" aria-label="知识图谱">
      <div class="graph-heading">
        <h2>知识图谱</h2>
        <button type="button" class="graph-open" aria-haspopup="dialog">
          放大
        </button>
      </div>
      <div class="graph-outer">
        <div class="graph-container"></div>
        <p class="graph-status" role="status"></p>
        <a class="graph-fallback" href={allNotes}>
          浏览全部笔记
        </a>
      </div>
      {current === "index" && (
        <ul class="graph-legend" aria-label="图例">
          <li>
            <span class="graph-legend-category" aria-hidden="true"></span>栏目归类
          </li>
          <li>
            <span class="graph-legend-link" aria-hidden="true"></span>笔记互链
          </li>
        </ul>
      )}
      <dialog class="global-graph-dialog" aria-label="全站知识图谱">
        <div class="graph-heading">
          <h2>全站知识图谱</h2>
          <form method="dialog">
            <button type="submit" autofocus>
              关闭
            </button>
          </form>
        </div>
        <div class="global-graph-container"></div>
        <p class="graph-status" role="status"></p>
        <a class="graph-fallback" href={allNotes}>
          浏览全部笔记
        </a>
        <ul class="graph-legend" aria-label="图例">
          <li>
            <span class="graph-legend-category" aria-hidden="true"></span>栏目归类
          </li>
          <li>
            <span class="graph-legend-link" aria-hidden="true"></span>笔记互链
          </li>
        </ul>
      </dialog>
    </section>
  )
}

Graph.css = style
Graph.afterDOMLoaded = script

export default (() => Graph) satisfies QuartzComponentConstructor
