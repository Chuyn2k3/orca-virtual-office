import { VIEW, at, desk, el, figure, nameplate, route, seatsFor, shell } from './scene.js'

const BUSY_MS = 4_000
const QUIET_MS = 9_000
const LONG_TURN = 30 * 60_000
const SPEED = 62 // px mỗi giây
const VERB = { handoff: 'giao việc cho', question: 'hỏi', reply: 'trả lời', note: 'nhắn' }
const $ = (id) => document.getElementById(id)
const still = matchMedia('(prefers-reduced-motion: reduce)')

const rooms = new Map()
let seen = null
let opened = null
let timer = 0

function ago(time) {
  const minutes = Math.floor((Date.now() - time) / 60_000)
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} giờ trước`
  return `${Math.floor(minutes / 1440)} ngày trước`
}
function lasted(time) {
  const minutes = Math.floor((Date.now() - time) / 60_000)
  return minutes < 1 ? 'chưa tới 1 phút' : minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`
}
const stuck = (person) => person.state === 'working' && person.since && Date.now() - person.since > LONG_TURN

function describe(person) {
  if (person.paused) return 'đang tạm nghỉ'
  if (person.state === 'waiting') return 'chờ bạn duyệt'
  if (person.state === 'working') return `đang làm ${lasted(person.since)}${stuck(person) ? ', lâu hơn bình thường, nên mở chat xem lại' : ''}`
  if (person.state === 'failed') return `lượt gần nhất bị lỗi, ${ago(person.since)}`
  return person.since ? `rảnh, làm xong ${ago(person.since)}` : 'chưa nhận việc nào ở đây'
}

function html(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

function makeRoom(room) {
  const svg = el('svg', { viewBox: `0 0 ${VIEW.width} ${VIEW.height}`, role: 'group' })
  svg.setAttribute('aria-label', `Phòng ${room.name}`)
  const card = html('p', { className: 'card', hidden: true })
  const node = html('section', { className: 'room' }, svg, card)
  // Chữ trong hình co theo bề rộng panel, nên bù lại để luôn đọc được.
  new ResizeObserver(([entry]) => svg.style.setProperty('--zoom', Math.min(1.5, Math.max(0.72, VIEW.width / Math.max(entry.contentRect.width, 1))))).observe(svg)
  return { node, svg, card, desks: new Map(), seats: new Map(), crew: '', queue: Promise.resolve() }
}

function furnish(view, room) {
  const names = room.people.map((person) => person.name)
  view.crew = names.join('|')
  const { seats, standing } = seatsFor(names)
  view.seats = seats
  view.desks.clear()
  view.svg.replaceChildren(shell(room.name))
  for (const [name, seat] of [...seats].sort(([, a], [, b]) => a.x + a.y - (b.x + b.y))) {
    const node = desk(name, seat)
    const toggle = () => { opened = opened === `${room.name}|${name}` ? null : `${room.name}|${name}`; paint(view, view.room) }
    node.addEventListener('click', toggle)
    node.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle() } })
    view.desks.set(name, node)
    view.svg.append(node)
  }
  view.names = new Map([...seats].map(([name, seat]) => [name, view.svg.appendChild(nameplate(name, seat))]))
  view.walkers = view.svg.appendChild(el('g'))
  view.node.querySelector('.standing')?.remove()
  if (standing.length) view.node.append(html('p', { className: 'standing', textContent: `Chưa có bàn: ${standing.join(', ')}` }))
}

function paint(view, room) {
  view.room = room
  if (view.crew !== room.people.map((person) => person.name).join('|')) furnish(view, room)
  let shown = null
  for (const person of room.people) {
    const node = view.desks.get(person.name)
    if (!node) continue
    const chosen = opened === `${room.name}|${person.name}`
    if (chosen) shown = person
    const away = node.classList.contains('away')
    node.setAttribute('class', `desk ${person.state}${stuck(person) ? ' stuck' : ''}${person.paused ? ' paused' : ''}${chosen ? ' chosen' : ''}${away ? ' away' : ''}`)
    view.names.get(person.name).setAttribute('class', `name ${person.state}${chosen ? ' chosen' : ''}`)
    node.setAttribute('aria-label', `${person.name}, ${describe(person)}`)
    node.setAttribute('aria-pressed', String(chosen))
    node.querySelector('title').textContent = `${person.name}: ${describe(person)}`
  }
  view.card.hidden = !shown
  if (shown) {
    view.card.replaceChildren(html('strong', { textContent: shown.name }), ` ${describe(shown)}`)
    if (shown.asked) view.card.append(html('span', {}, html('b', { textContent: 'Được giao' }), ` ${shown.asked}`))
    if (shown.said) view.card.append(html('span', {}, html('b', { textContent: 'Trả lời' }), ` ${shown.said}`))
  }
}

/** Người gửi cầm giấy đi tới bàn người nhận rồi quay về. Chỉ chạy khi có tin nhắn thật. */
async function deliver(view, message) {
  const from = view.seats.get(message.from)
  const to = view.seats.get(message.to)
  const home = view.desks.get(message.from)
  if (!from || !to || document.hidden) return
  const note = el('text', { class: 'note', x: 4, y: VIEW.height - 6 })
  note.textContent = `${message.from} ${VERB[message.kind]} ${message.to}`
  if (still.matches) {
    view.walkers.append(note)
    await new Promise((done) => setTimeout(done, 3_500))
    return note.remove()
  }
  const walker = el('g', { class: 'walker' }, figure(from, true))
  const paper = el('path', { class: 'paper', d: 'M5-18l8 2v9l-8-2z' })
  walker.append(paper)
  home.classList.add('away')
  view.walkers.append(walker)
  const go = async (path) => {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [at(...path[i - 1]), at(...path[i])]
      const move = [a, b].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` }))
      await walker.animate(move, { duration: (Math.hypot(b[0] - a[0], b[1] - a[1]) / SPEED) * 1000, fill: 'forwards' }).finished
    }
  }
  const path = route(from, to)
  try {
    await go(path)
    walker.classList.add('talking')
    view.walkers.append(note)
    await new Promise((done) => setTimeout(done, 1_700))
    paper.remove()
    note.remove()
    walker.classList.remove('talking')
    await go([...path].reverse())
  } finally {
    walker.remove()
    note.remove()
    home.classList.remove('away')
  }
}

function summary(office) {
  const all = office.rooms.flatMap((room) => room.people)
  const working = all.filter((person) => person.state === 'working').length
  const parts = [working ? `${working} bot đang làm` : 'Mọi người đang rảnh']
  if (office.workers.length) parts.push(`${office.workers.length} worker đang chạy`)
  if (office.waiting.length) parts.push(`${office.waiting.length} việc chờ bạn duyệt`)
  return `${parts.join(', ')}.`
}

function show(office) {
  document.body.classList.remove('broken')
  $('summary').textContent = office.rooms.length ? summary(office) : 'Chưa có bot nào. Tạo bot ở mục Bots trong Orca, văn phòng sẽ tự hiện.'
  $('waiting').replaceChildren(...office.waiting.map((item) => html('li', {}, html('strong', { textContent: item.bot }), ` chờ bạn duyệt: ${item.title}. Trả lời ở mục Needs you.`)))

  const names = new Set(office.rooms.map((room) => room.name))
  for (const [name, view] of rooms) if (!names.has(name)) { view.node.remove(); rooms.delete(name) }
  office.rooms.forEach((room, index) => {
    const view = rooms.get(room.name) ?? makeRoom(room)
    rooms.set(room.name, view)
    if ($('rooms').children[index] !== view.node) $('rooms').insertBefore(view.node, $('rooms').children[index] ?? null)
    paint(view, room)
  })

  $('workers').hidden = !office.workers.length
  $('workers').lastElementChild.replaceChildren(...office.workers.map((worker) => html('li', { textContent: `${worker.name} (${worker.agent})${worker.stalled ? ', có vẻ đang đứng im' : ''}` })))
  $('mail').hidden = !office.messages.length
  $('mail').lastElementChild.replaceChildren(...office.messages.slice(0, 6).map((m) => html('li', {}, html('strong', { textContent: `${m.from} ${VERB[m.kind]} ${m.to}` }), html('span', { textContent: m.subject }))))

  // Tin có sẵn lúc mở panel là chuyện đã qua, không diễn lại.
  const fresh = seen ? office.messages.filter((m) => !seen.has(m.id)).reverse().slice(-4) : []
  seen = new Set([...(seen ?? []), ...office.messages.map((m) => m.id)])
  for (const message of fresh) {
    const view = rooms.get(message.room)
    if (view) view.queue = view.queue.then(() => deliver(view, message)).catch(() => {})
  }
}

async function refresh() {
  clearTimeout(timer)
  let wait = QUIET_MS
  try {
    const office = await orca.plugin.request('office.read')
    show(office)
    if (office.workers.length || office.rooms.some((room) => room.people.some((p) => p.state === 'working'))) wait = BUSY_MS
  } catch (error) {
    document.body.classList.add('broken')
    $('summary').textContent = `Không đọc được trạng thái bot: ${error?.message ?? error}. Văn phòng sẽ tự thử lại.`
  }
  if (!document.hidden) timer = setTimeout(refresh, wait)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else refresh() })
refresh()
