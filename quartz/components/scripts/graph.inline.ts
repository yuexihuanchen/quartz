import {
  drag,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  select,
  zoom,
  zoomIdentity,
} from "d3"
import type { SimulationLinkDatum, SimulationNodeDatum } from "d3"
import type { ContentDetails } from "../../plugins/emitters/contentIndex"
import { isPublicNote, noteSection, sectionHref } from "../../util/noteSections"
import { FullSlug, resolveRelative, simplifySlug } from "../../util/path"

interface GraphNode extends SimulationNodeDatum {
  id: string
  title: string
  href: string
  section?: string
  category?: boolean
  current?: boolean
}

type EdgeKind = "category" | "link"

interface GraphLink extends SimulationLinkDatum<GraphNode> {
  source: GraphNode
  target: GraphNode
  kind: EdgeKind
}

function graphData(index: Record<string, ContentDetails>, current: FullSlug, overview: boolean) {
  const notes = new Map<string, GraphNode>()
  const categories = new Map<string, GraphNode>()
  for (const [key, page] of Object.entries(index)) {
    const slug = key as FullSlug
    if (!isPublicNote(slug)) continue
    const id = simplifySlug(slug)
    const section = noteSection(slug)
    notes.set(id, {
      id,
      title: page.title,
      href: resolveRelative(current, slug),
      section: section.path,
      current: current === slug,
    })
    if (overview && !categories.has(section.path)) {
      categories.set(section.path, {
        id: `category:${section.path}`,
        title: section.title,
        href: sectionHref(current, section.path),
        category: true,
        section: section.path,
      })
    }
  }

  const links: GraphLink[] = []
  const seen = new Set<string>()
  const neighbours = new Set<GraphNode>()
  const currentNode = notes.get(simplifySlug(current))
  if (currentNode) neighbours.add(currentNode)

  for (const [key, page] of Object.entries(index)) {
    const source = notes.get(simplifySlug(key as FullSlug))
    if (!source) continue
    if (overview) links.push({ source, target: categories.get(source.section!)!, kind: "category" })
    for (const link of page.links ?? []) {
      const target = notes.get(link)
      if (
        !target ||
        target === source ||
        (!overview && source !== currentNode && target !== currentNode)
      )
        continue
      const edge = JSON.stringify([source.id, target.id].sort())
      if (seen.has(edge)) continue
      seen.add(edge)
      links.push({ source, target, kind: "link" })
      neighbours.add(source)
      neighbours.add(target)
    }
  }
  const nodes = overview ? [...categories.values(), ...notes.values()] : [...neighbours]
  return { nodes, links }
}

function radius(node: GraphNode) {
  return node.category ? 8 : node.current ? 7 : 4.5
}

function renderGraph(
  container: HTMLElement,
  data: ReturnType<typeof graphData>,
  expanded: boolean,
) {
  const { nodes, links } = data
  const width = expanded ? 850 : 360
  const height = expanded ? 500 : 295
  const centers = new Map<string, { x: number; y: number }>()
  const categories = nodes.filter((node) => node.category)
  categories.forEach((node, i) => {
    const angle = (2 * Math.PI * i) / categories.length - Math.PI / 2
    const spread = categories.length > 1 ? 1 : 0
    centers.set(node.section!, {
      x: Math.cos(angle) * width * 0.31 * spread,
      y: Math.sin(angle) * height * 0.3 * spread,
    })
  })

  const simulation = forceSimulation(nodes)
    .force(
      "links",
      forceLink(links)
        .distance((edge) => (edge.kind === "category" ? 28 : 54))
        .strength((edge) => (edge.kind === "category" ? 0.5 : 0.18)),
    )
    .force("charge", forceManyBody().strength(-24))
    .force(
      "collision",
      forceCollide<GraphNode>((node) => radius(node) + 5),
    )
    .force(
      "x",
      forceX<GraphNode>((node) => centers.get(node.section ?? "")?.x ?? 0).strength((node) =>
        node.category ? 0.6 : 0.16,
      ),
    )
    .force(
      "y",
      forceY<GraphNode>((node) => centers.get(node.section ?? "")?.y ?? 0).strength((node) =>
        node.category ? 0.6 : 0.16,
      ),
    )
    .stop()
  simulation.tick(95)

  const xBound = Math.max(width / 2, ...nodes.map((node) => Math.abs(node.x!) + 48))
  const yBound = Math.max(height / 2, ...nodes.map((node) => Math.abs(node.y!) + 30))
  const svg = select(container)
    .append("svg")
    .attr("class", "graph-plot")
    .attr("viewBox", `${-xBound} ${-yBound} ${2 * xBound} ${2 * yBound}`)
    .attr("role", "group")
    .attr("aria-label", "知识图谱节点")
  const stage = svg.append("g")
  const lines = stage
    .append("g")
    .attr("aria-hidden", "true")
    .selectAll("line")
    .data(links)
    .join("line")
    .attr("class", (edge) => `graph-edge graph-edge-${edge.kind}`)
  const points = stage
    .append("g")
    .selectAll<SVGAElement, GraphNode>("a")
    .data(nodes)
    .join((enter) => enter.append<SVGAElement>("svg:a"))
    .attr("href", (node) => node.href)
    .attr("tabindex", 0)
    .attr("data-router-ignore", "")
    .attr("class", (node) =>
      node.category
        ? "graph-node graph-category"
        : node.current
          ? "graph-node graph-current"
          : "graph-node graph-note",
    )
    .attr("aria-label", (node) => node.title)
    .on("click", (event: MouseEvent, node) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      void window.spaNavigate(new URL(node.href, window.location.href))
    })

  points.append("title").text((node) => node.title)
  points
    .append("circle")
    .attr("class", "graph-hit-area")
    .attr("r", (node) => radius(node) + 4)
  points.append("circle").attr("class", "graph-dot").attr("r", radius)
  points
    .append("text")
    .attr("class", (node) =>
      node.category || node.current ? "graph-label graph-label-visible" : "graph-label",
    )
    .attr("y", (node) => -(radius(node) + (node.category ? 10 : 6)))
    .attr("text-anchor", "middle")
    .attr("aria-hidden", "true")
    .text((node) => node.title)

  const draw = () => {
    lines
      .attr("x1", (edge) => edge.source.x!)
      .attr("y1", (edge) => edge.source.y!)
      .attr("x2", (edge) => edge.target.x!)
      .attr("y2", (edge) => edge.target.y!)
    points.attr("transform", (node) => `translate(${node.x},${node.y})`)
  }
  draw()
  simulation.on("tick", draw)

  const zoomControl = zoom<SVGSVGElement, unknown>()
    .scaleExtent([0.45, 4])
    .on("zoom", (event) => stage.attr("transform", event.transform.toString()))
  svg.call(zoomControl)
  points.call(
    drag<SVGAElement, GraphNode>()
      .container(stage.node()!)
      .on("start", (event, node) => {
        if (!event.active) simulation.alphaTarget(0.25).restart()
        node.fx = node.x
        node.fy = node.y
      })
      .on("drag", (event, node) => {
        node.fx = event.x
        node.fy = event.y
      })
      .on("end", (event, node) => {
        if (!event.active) simulation.alphaTarget(0)
        node.fx = null
        node.fy = null
      }),
  )

  const controls = select(container).append("div").attr("class", "graph-controls")
  for (const [label, text, factor] of [
    ["放大图谱", "+", 1.35],
    ["缩小图谱", "−", 1 / 1.35],
    ["重置缩放", "重置", 0],
  ] as const) {
    controls
      .append("button")
      .attr("type", "button")
      .attr("aria-label", label)
      .text(text)
      .on("click", () => {
        if (factor) svg.call(zoomControl.scaleBy, factor)
        else svg.call(zoomControl.transform, zoomIdentity)
      })
  }
  return () => {
    simulation.stop()
    svg.on(".zoom", null)
    points.on(".drag", null)
    svg.remove()
    controls.remove()
  }
}

document.addEventListener("nav", (event: CustomEventMap["nav"]) => {
  const current = event.detail.url
  for (const graph of document.querySelectorAll<HTMLElement>("section.graph")) {
    const dialog = graph.querySelector<HTMLDialogElement>("dialog")!
    const open = graph.querySelector<HTMLButtonElement>(".graph-open")!
    const local = graph.querySelector<HTMLElement>(".graph-container")!
    const global = dialog.querySelector<HTMLElement>(".global-graph-container")!
    let active = true
    let disposeLocal: (() => void) | undefined
    let disposeGlobal: (() => void) | undefined

    async function draw(container: HTMLElement, overview: boolean, expanded: boolean) {
      const parent = container.parentElement!
      const status = parent.querySelector<HTMLElement>(".graph-status")!
      const fallback = parent.querySelector<HTMLAnchorElement>(".graph-fallback")!
      status.textContent = "正在加载图谱…"
      fallback.hidden = false
      try {
        const index = (await fetchData) as Record<string, ContentDetails>
        if (!active || (expanded && !dialog.open)) return
        const data = graphData(index, current, overview)
        if (!data.nodes.length) {
          status.textContent = "暂无可显示的笔记。"
          return
        }
        const dispose = renderGraph(container, data, expanded)
        status.textContent = !overview && data.links.length === 0 ? "这篇笔记暂时没有互链。" : ""
        fallback.hidden = true
        return dispose
      } catch {
        if (active) status.textContent = "图谱加载失败。"
      }
    }

    const show = async () => {
      if (dialog.open) return
      dialog.showModal()
      disposeGlobal = await draw(global, true, true)
    }
    const close = () => {
      disposeGlobal?.()
      disposeGlobal = undefined
    }
    const shortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "g" || (!event.ctrlKey && !event.metaKey) || event.shiftKey)
        return
      event.preventDefault()
      if (dialog.open) dialog.close()
      else void show()
    }
    const dismiss = (event: MouseEvent) => {
      if (event.target === dialog) {
        const bounds = dialog.getBoundingClientRect()
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          dialog.close()
      }
    }
    const dismissWithEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      dialog.close()
    }

    open.addEventListener("click", show)
    dialog.addEventListener("close", close)
    dialog.addEventListener("click", dismiss)
    dialog.addEventListener("keydown", dismissWithEscape)
    document.addEventListener("keydown", shortcut)
    void draw(local, current === "index", false).then((dispose) => {
      disposeLocal = dispose
    })
    window.addCleanup(() => {
      active = false
      disposeLocal?.()
      close()
      if (dialog.open) dialog.close()
      open.removeEventListener("click", show)
      dialog.removeEventListener("close", close)
      dialog.removeEventListener("click", dismiss)
      dialog.removeEventListener("keydown", dismissWithEscape)
      document.removeEventListener("keydown", shortcut)
    })
  }
})
