import { VIEW, at, avatar, board, core, desk, doorstep, drones, el, figure, lookOf, plateAt, pulse, route, seatsFor, shell, sign, trace } from './scene.js'

const BUSY_MS = 4_000
const QUIET_MS = 9_000
const LONG_TURN = 30 * 60_000
const SPEED = 95 // đơn vị hình mỗi giây
const VERB = { handoff: 'giao việc cho', question: 'hỏi', reply: 'trả lời', note: 'nhắn' }
const STATUS = { 'needs-you': 'Chờ bạn', 'in-progress': 'Đang làm', waiting: 'Đang đợi', planned: 'Sắp làm', done: 'Xong', cancelled: 'Đã bỏ' }
const ORDER = ['needs-you', 'in-progress', 'waiting', 'planned', 'done', 'cancelled']
const RANK = { waiting: 0, failed: 1, working: 2, idle: 3 }
const $ = (id) => document.getElementById(id)
const still = matchMedia('(prefers-reduced-motion: reduce)')
const pause = (ms) => new Promise((done) => setTimeout(done, ms))

let latest = null
let current = null
let seen = null
let timer = 0
let trips = Promise.resolve()
/** Các lớp của căn phòng, dựng lại mỗi khi đổi dự án hoặc đổi người. */
const stage = { crew: null, desks: new Map(), plates: new Map(), traces: new Map(), seats: new Map() }
/** Những dòng người dùng đang mở, giữ nguyên qua mỗi lần cập nhật. */
const opened = new Set()

const minutes = (time) => Math.max(0, Math.floor((Date.now() - time) / 60_000))
function span(time) {
  const m = minutes(time)
  return m < 1 ? 'dưới 1 phút' : m < 60 ? `${m} phút` : m < 48 * 60 ? `${Math.floor(m / 60)} giờ` : `${Math.floor(m / 1440)} ngày`
}
const ago = (time) => (time ? (minutes(time) < 1 ? 'vừa xong' : `${span(time)} trước`) : '')
const stuck = (person) => person.state === 'working' && person.since && Date.now() - person.since > LONG_TURN

/** Bỏ ký hiệu định dạng để dòng tóm tắt dễ đọc. */
const plain = (text) => (text ?? '').replace(/[`*#>|]+/g, '').replace(/\s+/g, ' ').trim()

function condition(person) {
  if (person.paused) return 'Đang tạm nghỉ'
  if (person.state === 'waiting') return 'Chờ bạn duyệt'
  if (person.state === 'failed') return `Bị lỗi ${ago(person.since)}`
  if (person.state === 'working') return `Đang làm ${span(person.since)}`
  return person.since ? `Xong ${ago(person.since)}` : 'Chưa có việc'
}

function html(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

/** Dòng mở ra được. Khóa giúp giữ trạng thái mở khi danh sách được dựng lại. */
function fold(key, className, head, body) {
  if (!body.length) return html('li', { className }, html('div', { className: 'head' }, ...head))
  const details = html('details', { open: opened.has(key) }, html('summary', { className: 'head' }, ...head), html('div', { className: 'body' }, ...body))
  details.dataset.key = key
  details.addEventListener('toggle', () => { if (details.isConnected) details.open ? opened.add(key) : opened.delete(key) })
  return html('li', { className }, details)
}

/** Chỉ dựng lại danh sách khi nội dung đổi, để không cướp chỗ đang đọc hay ô đang chọn. */
function fill(node, stamp, build) {
  if (node.dataset.stamp === stamp) return
  const focus = node.contains(document.activeElement) ? document.activeElement.closest('[data-key]')?.dataset.key : null
  node.dataset.stamp = stamp
  node.replaceChildren(...build())
  if (focus) node.querySelector(`[data-key="${CSS.escape(focus)}"] summary`)?.focus()
}

/** Ảnh đại diện có viền sáng theo vai; thêm người nhận thì hiện chồng ở góc. */
function face(name, other) {
  const node = html('span', { className: 'face' }, avatar(name))
  node.style.setProperty('--role', lookOf(name).light)
  if (other) node.append(avatar(other))
  return node
}

function pick(name) {
  const key = `p|${current}|${name}`
  opened.has(key) ? opened.delete(key) : opened.add(key)
  $('people').dataset.stamp = ''
  render()
  if (opened.has(key)) $('people').querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' })
}

function furnish(room) {
  const names = room.people.map((person) => person.name)
  stage.crew = `${room.name}|${names.join('|')}`
  stage.seats = seatsFor(names)
  stage.desks.clear()
  stage.plates.clear()
  stage.traces.clear()
  $('speech').hidden = true
  $('plates').replaceChildren()
  const scene = $('scene')
  const layer = () => el('g')
  Object.assign(stage, { board: layer(), core: layer(), drones: layer(), links: layer(), walkers: layer() })
  const wires = layer()
  const crew = layer()
  scene.setAttribute('viewBox', `0 0 ${VIEW.width} ${VIEW.height}`)
  scene.replaceChildren(shell(new Date().getHours()), sign(room.name), stage.board, wires, crew, stage.links, stage.core, stage.walkers, stage.drones)
  ;[...stage.seats].sort(([, a], [, b]) => a.x + a.y - (b.x + b.y)).forEach(([name, seat], i) => {
    const node = desk(seat, name, i)
    node.addEventListener('click', () => pick(name))
    stage.desks.set(name, node)
    crew.append(node)
    const wire = trace(seat, i)
    stage.traces.set(name, wire)
    wires.append(wire)
    const plate = html('button', { type: 'button' })
    const [x, y] = plateAt(seat)
    plate.style.left = `${(x / VIEW.width) * 100}%`
    plate.style.top = `${(y / VIEW.height) * 100}%`
    plate.style.setProperty('--role', seat.light)
    plate.addEventListener('click', () => pick(name))
    stage.plates.set(name, plate)
    $('plates').append(plate)
  })
  // Khởi động phòng một lần khi mở hoặc đổi dự án.
  scene.classList.remove('boot')
  void scene.getBoundingClientRect()
  scene.classList.add('boot')
}

function drawRoom(room, workers) {
  if (stage.crew !== `${room.name}|${room.people.map((person) => person.name).join('|')}`) furnish(room)
  const tasks = sorted(room.tasks)
  const stamp = JSON.stringify(tasks.map((task) => [task.id, task.status]))
  fill(stage.board, stamp, () => [board(tasks)])
  fill(stage.core, stamp, () => [core(tasks)])
  fill(stage.drones, JSON.stringify(workers.map((worker) => [worker.id, worker.stalled])), () => [drones(workers)])
  $('scene').classList.toggle('live', workers.length > 0 || room.people.some((person) => person.state === 'working'))
  for (const person of room.people) {
    const node = stage.desks.get(person.name)
    if (!node) continue
    const state = `${person.state}${stuck(person) ? ' stuck' : ''}${person.paused ? ' paused' : ''}`
    node.setAttribute('class', `desk ${state}${node.classList.contains('away') ? ' away' : ''}`)
    stage.traces.get(person.name).setAttribute('class', `trace ${state}`)
    const plate = stage.plates.get(person.name)
    plate.className = state
    plate.setAttribute('aria-label', `${person.name}: ${condition(person)}`)
    plate.setAttribute('aria-expanded', String(opened.has(`p|${current}|${person.name}`)))
    plate.textContent = person.name
  }
}

const sorted = (tasks) => [...tasks].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || b.at - a.at)

function drawPeople(room) {
  const active = room.people.filter((p) => p.since || p.state !== 'idle').sort((a, b) => RANK[a.state] - RANK[b.state] || (b.since ?? 0) - (a.since ?? 0))
  const unused = room.people.filter((p) => !active.includes(p))
  fill($('people'), JSON.stringify([current, active.map((p) => [p, condition(p)])]), () => active.map((person) => {
    const working = person.state === 'working' || person.state === 'waiting'
    const line = working ? person.asked : person.said || person.asked
    const body = []
    if (stuck(person)) body.push(html('p', { className: 'hint', textContent: 'Lâu hơn bình thường. Mở chat của bot này để xem có bị kẹt không.' }))
    if (person.asked) body.push(html('h3', { textContent: 'Được giao' }), html('p', { textContent: person.asked }))
    if (person.said) body.push(html('h3', { textContent: 'Trả lời gần nhất' }), html('p', { textContent: person.said }))
    const head = [face(person.name), html('span', { className: 'who' }, html('strong', { textContent: person.name }), html('span', { className: 'when', textContent: condition(person) }), html('span', { className: 'line', textContent: plain(line) }))]
    return fold(`p|${current}|${person.name}`, `person ${person.state}${stuck(person) ? ' stuck' : ''}`, head, body)
  }))
  $('unused').textContent = unused.length ? `Chưa có việc ở đây: ${unused.map((p) => p.name).join(', ')}` : ''
}

function drawTasks(room) {
  $('tasks').hidden = !room.tasks.length
  const rows = sorted(room.tasks)
  const counted = rows.filter((t) => t.status !== 'cancelled')
  const done = counted.filter((t) => t.status === 'done').length
  $('progress').replaceChildren(...[...counted].sort((a, b) => ORDER.indexOf(b.status) - ORDER.indexOf(a.status)).map((t) => html('i', { className: t.status })))
  $('tally').textContent = `${done} trên ${counted.length} việc đã xong`
  const shown = [...rows.filter((t) => t.status !== 'done' && t.status !== 'cancelled'), ...rows.filter((t) => t.status === 'done').slice(0, 5)]
  fill($('tasks').lastElementChild, JSON.stringify(shown.map((t) => [t, ago(t.at)])), () => shown.map((task) =>
    html('li', { className: 'task' }, html('span', { className: `chip ${task.status}`, textContent: STATUS[task.status] ?? task.status }), html('span', {}, task.title, html('small', { textContent: `${task.bot}, ${ago(task.at)}` })))))
}

function drawMail(room) {
  $('mail').hidden = !room.messages.length
  const shown = room.messages.slice(0, 10)
  fill($('mail').lastElementChild, JSON.stringify([current, shown.map((m) => [m.id, ago(m.at)])]), () => shown.map((m) =>
    fold(`m|${m.id}`, 'letter', [face(m.from, m.to), html('span', { className: 'who' }, html('strong', { textContent: `${m.from} ${VERB[m.kind]} ${m.to}` }), html('span', { className: 'when', textContent: ago(m.at) }), html('span', { className: 'line', textContent: m.subject }))], m.body ? [html('p', { textContent: m.body })] : [])))
}

function headline(room, workers) {
  const count = (state) => room.people.filter((p) => p.state === state).length
  const parts = []
  if (count('working')) parts.push(`${count('working')} bot đang làm`)
  if (workers.length) parts.push(`${workers.length} worker đang chạy`)
  if (count('failed')) parts.push(`${count('failed')} bot bị lỗi`)
  if (parts.length) return `${parts.join(', ')}.`
  const last = Math.max(0, ...room.people.map((p) => p.since ?? 0))
  return last ? `Mọi người đang rảnh. Việc gần nhất xong ${ago(last)}.` : 'Phòng đã sẵn sàng. Nhắn @Manager trong nhóm chat để giao việc đầu tiên.'
}

function drawTabs(rooms) {
  $('tabs').hidden = rooms.length < 2
  const mood = (room) => (room.people.some((p) => p.state === 'waiting') ? 'waiting' : room.people.some((p) => p.state === 'working') ? 'working' : '')
  fill($('tabs'), JSON.stringify([current, rooms.map((r) => [r.name, mood(r)])]), () => rooms.map((room) => {
    const tab = html('button', { type: 'button', className: mood(room), textContent: room.name })
    if (room.name === current) tab.setAttribute('aria-current', 'true')
    tab.addEventListener('click', () => { current = room.name; render() })
    return tab
  }))
}

function render() {
  const { rooms, workers } = latest
  $('office').hidden = !rooms.length
  if (!rooms.length) {
    $('tabs').hidden = true
    $('calls').replaceChildren()
    $('summary').textContent = 'Chưa có bot nào. Tạo bot ở mục Bots trong Orca, văn phòng sẽ tự hiện.'
    return
  }
  const room = rooms.find((r) => r.name === current) ?? rooms[0]
  current = room.name
  drawTabs(rooms)
  $('summary').textContent = headline(room, workers)
  const calls = rooms.flatMap((r) => r.tasks.filter((t) => t.status === 'needs-you').map((t) => ({ ...t, room: r.name })))
  fill($('calls'), JSON.stringify([current, calls]), () => calls.map((t) => html('li', {}, html('strong', { textContent: `${t.bot} chờ bạn duyệt${t.room === current ? '' : ` ở ${t.room}`}` }), html('span', { textContent: t.title }), html('small', { textContent: 'Trả lời ở mục Needs you của Orca.' }))))
  drawRoom(room, workers)
  drawPeople(room)
  drawTasks(room)
  $('workers').hidden = !workers.length
  $('workers').lastElementChild.replaceChildren(...workers.map((w) => html('li', { className: 'task' }, html('span', { className: `chip ${w.stalled ? 'needs-you' : 'in-progress'}`, textContent: w.stalled ? 'Đứng im' : 'Đang chạy' }), html('span', {}, w.name, html('small', { textContent: w.agent })))))
  drawMail(room)
}

const place = (node, [x, y]) => {
  node.style.left = `${Math.min(Math.max((x / VIEW.width) * 100, 26), 74)}%`
  node.style.top = `${(y / VIEW.height) * 100}%`
}

/** Giao việc: người gửi mang bảng sáng tới tận bàn rồi quay về. */
async function walk(from, to, home, say) {
  const tablet = el('path', { d: 'M6-24l12 3.500v12l-12-3.500z', class: 'carried' })
  const walker = el('g', { class: 'walker' }, figure(from, true), tablet)
  walker.style.setProperty('--role', from.light)
  home.classList.add('away')
  stage.walkers.append(walker)
  const go = async (steps) => {
    for (let i = 1; i < steps.length; i++) {
      const [a, b] = [at(...steps[i - 1]), at(...steps[i])]
      await walker.animate([a, b].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: Math.max(1, (Math.hypot(b[0] - a[0], b[1] - a[1]) / SPEED) * 1000), fill: 'forwards' }).finished
    }
  }
  try {
    const steps = route(from, to)
    await go(steps)
    walker.classList.add('talking')
    say(at(...doorstep(to), 62))
    await pause(2_600)
    $('speech').hidden = true
    tablet.remove()
    walker.classList.remove('talking')
    await go([...steps].reverse())
  } finally {
    walker.remove()
    home.classList.remove('away')
  }
}

/** Hỏi, trả lời, nhắn: một gói dữ liệu chạy dọc sàn sang bàn người nhận. */
async function transmit(from, to, say) {
  const node = pulse(route(from, to), to, from.light)
  stage.links.append(node)
  try {
    const length = node.firstChild.getTotalLength()
    const timing = { duration: Math.max(500, (length / 260) * 1000), easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'forwards' }
    const [tail, spark, hot, ripple] = node.children
    tail.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], timing)
    hot.animate([{ strokeDashoffset: 3 }, { strokeDashoffset: -97 }], timing)
    await spark.animate([{ strokeDashoffset: 12 }, { strokeDashoffset: -88 }], timing).finished
    ripple.animate([{ opacity: 1, transform: 'scale(.35)' }, { opacity: 0, transform: 'scale(1.25)' }], { duration: 900, easing: 'ease-out', fill: 'forwards' })
    say(at(to.x, to.y - 0.7, 66))
    await pause(2_400)
    await node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished
  } finally {
    node.remove()
    $('speech').hidden = true
  }
}

/** Diễn lại một tin nhắn thật vừa tới. */
async function deliver(roomName, message) {
  if (document.hidden || current !== roomName) return
  const crew = stage.crew
  const from = stage.seats.get(message.from)
  const to = stage.seats.get(message.to)
  if (!from || !to) return
  const speech = $('speech')
  const say = (spot) => {
    if (stage.crew !== crew) return
    speech.replaceChildren(html('strong', { textContent: `${message.from} ${VERB[message.kind]} ${message.to}` }), ` ${message.subject}`)
    place(speech, spot)
    speech.hidden = false
  }
  if (still.matches) {
    say(at(to.x, to.y - 0.7, 66))
    await pause(4_000)
    speech.hidden = true
    return
  }
  await (message.kind === 'handoff' ? walk(from, to, stage.desks.get(message.from), say) : transmit(from, to, say))
}

async function refresh() {
  clearTimeout(timer)
  let wait = QUIET_MS
  try {
    latest = await orca.plugin.request('office.read')
    document.body.classList.remove('broken')
    render()
    if (latest.workers.length || latest.rooms.some((room) => room.people.some((p) => p.state === 'working'))) wait = BUSY_MS
    // Tin có sẵn lúc mở panel là chuyện đã qua, không diễn lại.
    const mail = latest.rooms.flatMap((room) => room.messages.map((message) => [room.name, message]))
    if (seen) for (const [room, message] of mail.filter(([, m]) => !seen.has(m.id)).sort((a, b) => a[1].at - b[1].at).slice(-4)) trips = trips.then(() => deliver(room, message)).catch(() => {})
    seen = new Set([...(seen ?? []), ...mail.map(([, message]) => message.id)])
  } catch (error) {
    document.body.classList.add('broken')
    $('summary').textContent = `Không đọc được trạng thái bot: ${error?.message ?? error}. Văn phòng sẽ tự thử lại.`
  }
  if (!document.hidden) timer = setTimeout(refresh, wait)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else refresh() })
refresh()
