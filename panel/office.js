import { VIEW, at, avatar, board, core, crane, desk, doorstep, el, figure, ghosts, glide, lookOf, plateAt, route, seatsFor, shell, sign, stars, trace, turtle } from './scene.js'
import { quipOf, titleOf } from './names.js'

const BUSY_MS = 4_000
const QUIET_MS = 9_000
const LONG_TURN = 30 * 60_000
const NAP = 45 * 60_000 // rảnh lâu hơn chừng này thì ngủ gật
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
let shown = ''
let timer = 0
let quipTimer = 0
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
const ago = (time) => (time ? (minutes(time) < 1 ? 'vừa nãy' : `${span(time)} trước`) : '')
const since = (verb, time) => (minutes(time) < 1 ? `vừa ${verb}` : `${verb} ${ago(time)}`)
const capital = (text) => text[0].toUpperCase() + text.slice(1)
const stuck = (person) => person.state === 'working' && person.since && Date.now() - person.since > LONG_TURN
const asleep = (person) => person.state === 'idle' && person.since && Date.now() - person.since > NAP

/** Bỏ ký hiệu định dạng để dòng tóm tắt dễ đọc. */
const plain = (text) => (text ?? '').replace(/[`*#>|]+/g, '').replace(/\s+/g, ' ').trim()

function condition(person) {
  if (person.paused) return 'Đang tạm nghỉ'
  if (person.state === 'waiting') return 'Chờ bạn duyệt'
  if (person.state === 'failed') return person.since ? capital(since('bị lỗi', person.since)) : 'Bị lỗi'
  if (person.state === 'working') return `Đang làm ${span(person.since)}`
  return person.since ? capital(since('xong', person.since)) : 'Chưa có việc'
}

const called = (name) => (titleOf(name) ? `${name} (${titleOf(name)})` : name)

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
  chat(name)
  $('people').dataset.stamp = ''
  render()
  if (opened.has(key)) $('people').querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' })
}

const move = (node, frames, options) => (still.matches ? null : node?.animate(frames, options))
const hop = (node, high = 9) => node?.querySelectorAll('.figure, .hands').forEach((part) => move(part, [{ transform: 'none' }, { transform: `translateY(${-high}px)`, easing: 'ease-in' }, { transform: 'scale(1.06, .92)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }))

/** Bấm vào bot thì bot nhảy lên và nói một câu. */
function chat(name) {
  const person = latest.rooms.find((room) => room.name === current)?.people.find((one) => one.name === name)
  const seat = stage.seats.get(name)
  if (!person || !seat) return
  hop(stage.desks.get(name))
  if (!$('speech').hidden) return
  const quip = $('quip')
  quip.replaceChildren(html('strong', { textContent: called(name) }), ` ${quipOf(name, person.state, { stuck: stuck(person), asleep: asleep(person) })}`)
  place(quip, at(seat.x, seat.y - 0.7, 66))
  quip.hidden = false
  clearTimeout(quipTimer)
  quipTimer = setTimeout(() => { quip.hidden = true }, 3_600)
}

/** Vừa xong việc thì nhảy mừng, sao bắn ra. */
function cheer(name) {
  if (still.matches) return
  hop(stage.desks.get(name), 14)
  const burst = stars(stage.seats.get(name))
  stage.walkers.append(burst)
  const flights = [...burst.children].map((star, i) => {
    const turn = -Math.PI / 2 + (i - 2) * 0.62
    return star.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(turn) * 34}px, ${Math.sin(turn) * 34}px) rotate(120deg)`, opacity: 0 }], { duration: 950, easing: 'ease-out', fill: 'forwards' }).finished
  })
  Promise.all(flights).catch(() => {}).then(() => burst.remove())
}

/** Thỉnh thoảng một bot rảnh cựa quậy. Chỉ một cử động ngắn mỗi lần, nên lúc vắng việc máy gần như không phải vẽ gì. */
const ANTICS = [
  (node) => move(node.querySelector('.eyes'), [{ transform: 'none' }, { transform: 'scaleY(.1)' }, { transform: 'none' }, { transform: 'scaleY(.1)' }, { transform: 'none' }], { duration: 520 }),
  (node) => move(node.querySelector('.head'), [{ transform: 'none' }, { transform: 'translateX(-2.500px) rotate(-7deg)', offset: 0.2 }, { transform: 'translateX(-2.500px) rotate(-7deg)', offset: 0.45 }, { transform: 'translateX(2.500px) rotate(7deg)', offset: 0.65 }, { transform: 'translateX(2.500px) rotate(7deg)', offset: 0.85 }, { transform: 'none' }], { duration: 1_800, easing: 'ease-in-out' }),
  (node) => move(node.querySelector('.arms'), [{ transform: 'none' }, { transform: 'translateY(-13px)', offset: 0.3 }, { transform: 'translateY(-13px)', offset: 0.7 }, { transform: 'none' }], { duration: 1_300, easing: 'ease-in-out' }),
  (node) => hop(node, 6)
]
const snore = (node) => move(node.querySelector('.snore'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(4px, -8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1_900 })
const stroll = () => move($('scene').querySelector('.turtle'), [{ transform: 'none' }, { transform: 'translate(-9px, 4.500px)', offset: 0.4 }, { transform: 'translate(-9px, 4.500px)', offset: 0.55 }, { transform: 'none' }], { duration: 3_600 })
function fidget() {
  setTimeout(fidget, 3_500 + Math.random() * 3_500)
  if (document.hidden || still.matches || $('stage').classList.contains('offstage') || $('office').hidden) return
  if (Math.random() < 0.18) return stroll()
  const free = [...stage.desks.values()].filter((node) => node.classList.contains('idle') && !node.classList.contains('away'))
  const node = free[Math.floor(Math.random() * free.length)]
  if (node) node.classList.contains('asleep') ? snore(node) : ANTICS[Math.floor(Math.random() * ANTICS.length)](node)
}

/** Đom đóm bay dọc dây khi bot đang làm; bot kẹt lâu thì bay chậm. */
function fly(name, state) {
  const wire = stage.traces.get(name)
  const speed = state.startsWith('working') ? (state.includes('stuck') ? 0.3 : 1) : 0
  if (!speed || still.matches) {
    wire.flight?.cancel()
    wire.flight = null
    return
  }
  wire.flight ??= wire.fly.animate(wire.frames, { duration: (wire.length / 70) * 1000, iterations: Infinity })
  wire.flight.playbackRate = speed
}

function furnish(room) {
  const names = room.people.map((person) => person.name)
  stage.crew = `${room.name}|${names.join('|')}`
  stage.seats = seatsFor(names)
  stage.desks.clear()
  stage.plates.clear()
  stage.traces.clear()
  $('speech').hidden = $('quip').hidden = true
  $('plates').replaceChildren()
  const scene = $('scene')
  const layer = () => el('g')
  Object.assign(stage, { board: layer(), core: layer(), ghosts: layer(), links: layer(), walkers: layer() })
  const wires = layer()
  const crew = layer()
  scene.setAttribute('viewBox', `0 0 ${VIEW.width} ${VIEW.height}`)
  scene.replaceChildren(shell(new Date().getHours()), sign(room.name), stage.board, wires, turtle(), crew, stage.core, stage.walkers, stage.ghosts, stage.links)
  ;[...stage.seats].sort(([, a], [, b]) => a.x + a.y - (b.x + b.y)).forEach(([name, seat], i) => {
    const node = desk(seat, name, i)
    node.addEventListener('click', () => pick(name))
    stage.desks.set(name, node)
    crew.append(node)
    const wire = trace(seat, i)
    stage.traces.set(name, wire)
    wires.append(wire.node)
    const plate = html('button', { type: 'button' }, name, html('small', { textContent: titleOf(name) }))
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
  fill(stage.ghosts, JSON.stringify(workers.map((worker) => [worker.id, worker.stalled])), () => [ghosts(workers)])
  $('scene').classList.toggle('live', workers.length > 0 || room.people.some((person) => person.state === 'working'))
  // Có người đang làm thì các bàn rảnh lùi vào bóng tối.
  $('scene').classList.toggle('busy', room.people.some((person) => person.state === 'working'))
  for (const person of room.people) {
    const node = stage.desks.get(person.name)
    if (!node) continue
    const state = `${person.state}${stuck(person) ? ' stuck' : ''}${asleep(person) ? ' asleep' : ''}${person.paused ? ' paused' : ''}`
    if (node.classList.contains('working') && person.state === 'idle') cheer(person.name)
    node.setAttribute('class', `desk ${state}${node.classList.contains('away') ? ' away' : ''}`)
    stage.traces.get(person.name).node.setAttribute('class', `trace ${state}`)
    fly(person.name, state)
    const plate = stage.plates.get(person.name)
    plate.className = state
    plate.setAttribute('aria-label', `${called(person.name)}: ${condition(person)}`)
    plate.setAttribute('aria-expanded', String(opened.has(`p|${current}|${person.name}`)))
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
    if (person.asked) body.push(html('h3', { textContent: person.told ? 'Tin nhận gần nhất' : 'Được giao' }), html('p', { textContent: person.asked }))
    if (person.said) body.push(html('h3', { textContent: 'Trả lời gần nhất' }), html('p', { textContent: person.said }))
    const head = [face(person.name), html('span', { className: 'who' }, html('strong', {}, `${person.name} `, html('em', { textContent: titleOf(person.name) })), html('span', { className: 'when', textContent: condition(person) }), html('span', { className: 'line', textContent: plain(line) }))]
    return fold(`p|${current}|${person.name}`, `person ${person.state}${stuck(person) ? ' stuck' : ''}`, head, body)
  }))
  $('unused').textContent = unused.length ? `Chưa có việc ở đây: ${unused.map((p) => called(p.name)).join(', ')}` : ''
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
  if (count('waiting')) parts.push(`${count('waiting')} bot đang chờ bạn`)
  if (count('failed')) parts.push(`${count('failed')} bot bị lỗi`)
  if (parts.length) return `${parts.join(', ')}.`
  const last = Math.max(0, ...room.people.map((p) => p.since ?? 0))
  return last ? `Mọi người đang rảnh. Việc gần nhất ${since('xong', last)}.` : 'Phòng đã sẵn sàng. Nhắn @Manager trong nhóm chat để giao việc đầu tiên.'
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

/** Giao việc: người gửi cầm cuộn thánh chỉ tới tận bàn rồi quay về. */
async function walk(from, to, home, say) {
  const order = el('g', { class: 'decree' }, el('path', { d: 'M3-25h15v9h-15z', class: 'decree-paper' }), el('path', { d: 'M3-27v13M18-27v13', class: 'decree-rod' }))
  const walker = el('g', { class: 'walker' }, figure(from, true), order)
  home.classList.add('away')
  stage.walkers.append(walker)
  const go = (steps) => {
    const { length, frames } = glide(steps)
    return walker.animate(frames, { duration: Math.max(1, (length / SPEED) * 1000), fill: 'forwards' }).finished
  }
  try {
    const steps = route(from, to)
    await go(steps)
    walker.classList.add('talking')
    hop(stage.desks.get(to.name), 7)
    say(at(...doorstep(to), 62))
    await pause(2_600)
    $('speech').hidden = true
    order.remove()
    walker.classList.remove('talking')
    await go([...steps].reverse())
  } finally {
    walker.remove()
    home.classList.remove('away')
  }
}

/** Hỏi, trả lời, nhắn: hạc giấy bay sang bàn người nhận. */
async function transmit(from, to, say) {
  const { node, bird, ripple, frames, far } = crane(from, to, from.light)
  stage.links.append(node)
  try {
    await bird.animate(frames, { duration: Math.max(1_100, (far / 170) * 1000), easing: 'ease-in-out', fill: 'forwards' }).finished
    ripple.animate([{ opacity: 1, transform: 'scale(.35)' }, { opacity: 0, transform: 'scale(1.25)' }], { duration: 900, easing: 'ease-out', fill: 'forwards' })
    hop(stage.desks.get(to.name), 7)
    say(at(to.x, to.y - 0.7, 66))
    bird.remove()
    await pause(2_600)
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
  const to = stage.seats.get(message.to) && { ...stage.seats.get(message.to), name: message.to }
  if (!from || !to) return
  const speech = $('speech')
  const say = (spot) => {
    if (stage.crew !== crew) return
    speech.replaceChildren(html('strong', { textContent: `${message.from} ${VERB[message.kind]} ${message.to}` }), ` ${message.subject}`)
    place(speech, spot)
    $('quip').hidden = true
    speech.hidden = false
  }
  if (still.matches) {
    say(at(to.x, to.y - 0.7, 66))
    await pause(4_000)
    speech.hidden = true
    return
  }
  // Bảng tên mờ đi một lúc để nhìn rõ người đưa tin.
  $('plates').className = 'dim'
  try {
    await (message.kind === 'handoff' ? walk(from, to, stage.desks.get(message.from), say) : transmit(from, to, say))
  } finally {
    $('plates').className = ''
  }
}

async function refresh() {
  clearTimeout(timer)
  let wait = QUIET_MS
  try {
    latest = await orca.plugin.request('office.read')
    document.body.classList.remove('broken')
    // Dữ liệu như cũ thì thôi vẽ lại; mỗi phút vẫn vẽ một lần để dòng "mấy phút trước" đúng.
    const stamp = `${Math.floor(Date.now() / 60_000)}${JSON.stringify(latest)}`
    if (stamp !== shown) render()
    shown = stamp
    if (latest.workers.length || latest.rooms.some((room) => room.people.some((p) => p.state === 'working'))) wait = BUSY_MS
    // Tin có sẵn lúc mở panel là chuyện đã qua, không diễn lại.
    const mail = latest.rooms.flatMap((room) => room.messages.map((message) => [room.name, message]))
    if (seen) for (const [room, message] of mail.filter(([, m]) => !seen.has(m.id)).sort((a, b) => a[1].at - b[1].at).slice(-4)) trips = trips.then(() => deliver(room, message)).catch(() => {})
    seen = new Set([...(seen ?? []), ...mail.map(([, message]) => message.id)])
  } catch (error) {
    shown = ''
    document.body.classList.add('broken')
    $('summary').textContent = `Không đọc được trạng thái bot: ${error?.message ?? error}. Văn phòng sẽ tự thử lại.`
  }
  if (!document.hidden) timer = setTimeout(refresh, wait)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else refresh() })
// Cuộn khỏi căn phòng thì cho mọi cử động nghỉ.
new IntersectionObserver(([{ isIntersecting }]) => {
  $('stage').classList.toggle('offstage', !isIntersecting)
  for (const one of $('scene').getAnimations({ subtree: true })) isIntersecting ? one.playState === 'paused' && one.play() : one.playState === 'running' && one.pause()
}).observe($('stage'))
refresh()
fidget()
