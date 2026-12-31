// Vẽ trung tâm điều hành nhìn nghiêng. Sàn tính bằng ô (x sang phải, y về phía người xem), z là chiều cao tính bằng px.
const NS = 'http://www.w3.org/2000/svg'
const CELL = 26
const WIDE = 10.6
const DEEP = 8.6
const WALL = 92
const LEFT = DEEP * CELL + 6
const TOP = WALL + 8
export const VIEW = { width: (WIDE + DEEP) * CELL + 12, height: TOP + ((WIDE + DEEP) * CELL) / 2 + 16 }

/** Các hàng so le để bảng tên hàng trên không đè lên mặt người hàng dưới. `light` là màu ánh sáng riêng của từng vai. */
const SEATS = {
  manager: { x: 2, y: 1.7, light: '#5b8cff', shirt: '#2f4f9e', hair: '#2b2a33', extra: 'tau fedora shades brows', prop: 'gourd' },
  ba: { x: 5.2, y: 1.7, light: '#a58bff', shirt: '#8a4a1f', hair: '#2f2430', extra: 'tau skullcap brows longbeard', prop: 'scroll' },
  designer: { x: 8.4, y: 1.7, light: '#ef86ff', shirt: '#7b2f8c', hair: '#2a2028', extra: 'robe crown brows chin', prop: 'swatches' },
  ideas: { x: 2.5, y: 4.6, light: '#ffd24d', shirt: '#d63a34', hair: '#1d1a20', extra: 'round tau doll brows toad', prop: 'bulb' },
  devlead: { x: 5.7, y: 4.6, light: '#35d3e6', shirt: '#a89566', hair: '#5b5560', extra: 'kaki brows papermask', prop: 'ruler' },
  developer: { x: 8.9, y: 4.6, light: '#4be3a0', shirt: '#23734d', hair: '#4a4547', extra: 'spiky brows dragon rat', prop: 'mug' },
  docs: { x: 3, y: 7.4, light: '#9fc0ea', shirt: '#d98a2b', hair: '', extra: 'big robe bald beads brows white longbeard', prop: 'books' },
  qa: { x: 6.2, y: 7.4, light: '#bfe34e', shirt: '#3f3a4c', hair: '#1f1b22', extra: 'long lady baba khanran gold', prop: 'needles' }
}
const GUEST = { light: '#7fd0ff', shirt: '#5f8f9f', hair: '#3a3238', extra: '', prop: 'mug' }
const CORE = { x: 8.8, y: 7.85 }

/** Bot ngoài 8 vai quen thuộc ngồi vào bàn nào còn trống; hết bàn thì chỉ có tên trong danh sách. */
export function seatsFor(names) {
  const taken = new Set(names.map((name) => name.toLowerCase()))
  const spare = Object.entries(SEATS).filter(([role]) => !taken.has(role)).map(([, { x, y }]) => ({ x, y }))
  const seats = new Map()
  for (const name of names) {
    const place = SEATS[name.toLowerCase()] ?? (spare.length ? { ...GUEST, ...spare.shift() } : null)
    if (place) seats.set(name, place)
  }
  return seats
}
export const lookOf = (name) => SEATS[name.toLowerCase()] ?? GUEST

export function el(name, attrs = {}, ...children) {
  const node = document.createElementNS(NS, name)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.append(...children)
  return node
}
const path = (d, cls, more) => el('path', { d, ...(cls ? { class: cls } : {}), ...more })
export const at = (x, y, z = 0) => [LEFT + (x - y) * CELL, TOP + ((x + y) * CELL) / 2 - z]
const face = (cls, ...corners) => el('polygon', { class: cls, points: corners.map((c) => at(...c).map((n) => n.toFixed(1)).join(',')).join(' ') })
const flat = (cls, x, y, w, d, z = 0) => face(cls, [x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z])
const onLeft = (cls, y, w, z0, z1) => face(cls, [0, y, z0], [0, y + w, z0], [0, y + w, z1], [0, y, z1])
const onRight = (cls, x, w, z0, z1) => face(cls, [x, 0, z0], [x + w, 0, z0], [x + w, 0, z1], [x, 0, z1])

function solid(cls, x, y, w, d, z0, z1) {
  const [x1, y1] = [x + w, y + d]
  return el('g', { class: cls },
    face('l', [x, y1, z0], [x1, y1, z0], [x1, y1, z1], [x, y1, z1]),
    face('r', [x1, y, z0], [x1, y1, z0], [x1, y1, z1], [x1, y, z1]),
    flat('t', x, y, w, d, z1))
}
function shadow(x, y, rx, ry = rx / 2) {
  const [cx, cy] = at(x, y)
  return el('ellipse', { class: 'shadow', cx, cy, rx, ry })
}

/** Nhiều mặt cùng màu gộp vào một nét vẽ, để trình duyệt giữ ít phần tử hơn. */
const many = (cls, faces) => path(faces.map((corners) => `M${corners.map((c) => at(...c).map((n) => n.toFixed(1)).join(' ')).join('L')}z`).join(''), cls)
const lines = (cls, rows) => path(rows.map((points) => points.map((p, i) => `${i ? 'L' : 'M'}${at(...p).map((n) => n.toFixed(1)).join(' ')}`).join('')).join(''), cls)
const line = (cls, ...points) => lines(cls, [points])
const stops = (...rows) => rows.map(([offset, cls]) => el('stop', { offset, class: cls }))

/** Tủ máy chủ: đèn chỉ nháy khi có bot hoặc worker đang chạy. */
function rack(x, y, w, d) {
  const slots = []
  const leds = [[], []]
  for (let row = 0; row < 7; row++) {
    const z = 5 + row * 7.6
    slots.push([[x + w, y + 0.12, z], [x + w, y + d - 0.12, z], [x + w, y + d - 0.12, z + 5.2], [x + w, y + 0.12, z + 5.2]])
    for (let i = 0; i < 3; i++) {
      const from = y + 0.24 + i * 0.17
      leds[(row * 2 + i) % 3 ? 1 : 0].push([[x + w, from, z + 1.8], [x + w, from + 0.08, z + 1.8], [x + w, from + 0.08, z + 3.6], [x + w, from, z + 3.6]])
    }
  }
  return el('g', { class: 'rack' }, shadow(x + 0.5, y + d / 2, 34), solid('case', x, y, w, d, 0, 60), many('slot', slots), many('led', leds[0]), many('led led-b', leds[1]))
}

/** Đèn lồng treo dọc vách kính. */
function lantern(y, drop) {
  const [x, top] = at(0.25, y, 88)
  return el('g', { class: 'lantern', transform: `translate(${x} ${top})` }, path(`M0 0v${drop}`, 'cord'), el('ellipse', { class: 'lamp-glow', cy: drop + 7, rx: 13, ry: 12 }), el('ellipse', { class: 'lamp', cy: drop + 7, rx: 7.5, ry: 6.5 }), path(`M-3 ${drop + 0.8}h6M-3 ${drop + 13.2}h6M0 ${drop + 13.5}v5`, 'lamp-trim'))
}

/** Vỏ phòng: kính nhìn ra thành phố theo giờ thật, sàn lưới phát sáng, màn hình lớn trên tường. */
export function shell(hour) {
  const time = hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'dusk' : 'night'
  const g = el('g', { class: `shell ${time}` })
  g.append(el('defs', {},
    el('linearGradient', { id: 'floor', x1: 0, y1: 0, x2: 0, y2: 1 }, ...stops(['0', 'floor-far'], ['1', 'floor-near'])),
    el('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, ...stops(['0', 'sky-top'], ['1', 'sky-low'])),
    el('linearGradient', { id: 'cone', x1: 0, y1: 1, x2: 0, y2: 0 }, ...stops(['0', 'cone-a'], ['1', 'cone-b'])),
    el('radialGradient', { id: 'spill' }, ...stops(['0', 'cone-a'], ['1', 'cone-b']))))
  g.append(onLeft('wall-l', 0, DEEP, 0, WALL), onRight('wall-r', 0, WIDE, 0, WALL))
  // Kính và thành phố bên ngoài
  g.append(onLeft('sky', 0.4, 7.8, 12, 82))
  const towers = [[0.5, 0.8, 34], [1.35, 0.6, 52], [2.05, 0.95, 28], [3.1, 0.55, 60], [3.75, 0.9, 40], [4.8, 0.6, 24], [5.5, 0.8, 48], [6.4, 0.65, 33], [7.15, 0.9, 44]]
  const lit = []
  towers.forEach(([y, w, h], i) => {
    g.append(onLeft(i % 2 ? 'tower far' : 'tower', y, w, 12, 12 + h))
    for (let z = 17; z < 8 + h; z += 6) for (let k = 0; k * 0.2 + 0.1 < w - 0.12; k++) if ((i * 7 + z * 3 + k * 5) % 4 < 2) {
      const from = y + 0.1 + k * 0.2
      lit.push([[0, from, z], [0, from + 0.09, z], [0, from + 0.09, z + 2.4], [0, from, z + 2.4]])
    }
  })
  g.append(many('lit', lit), lines('mullion', [...[0.4, 2.35, 4.3, 6.25, 8.2].map((y) => [[0, y, 12], [0, y, 82]]), [[0, 0.4, 82], [0, 8.2, 82]], [[0, 0.4, 12], [0, 8.2, 12]]]))
  // Sàn
  g.append(face('slab-l', [0, DEEP, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -10], [0, DEEP, -10]), face('slab-r', [WIDE, 0, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -10], [WIDE, 0, -10]))
  g.append(flat('floor', 0, 0, WIDE, DEEP))
  const grid = []
  for (let x = 1; x < WIDE; x++) grid.push([[x, 0], [x, DEEP]])
  for (let y = 1; y < DEEP; y++) grid.push([[0, y], [WIDE, y]])
  g.append(lines('grid', grid))
  g.append(line('edge soft', [0, DEEP, -4], [WIDE, DEEP, -4], [WIDE, 0, -4]), line('edge', [0, DEEP, -4], [WIDE, DEEP, -4], [WIDE, 0, -4]))
  g.append(line('edge soft', [0, DEEP, 1], [0, 0, 1], [WIDE, 0, 1]), line('edge', [0, DEEP, 1], [0, 0, 1], [WIDE, 0, 1]))
  g.append(onRight('screen-frame', 5.5, 4.8, 20, 84), onRight('screen', 5.62, 4.56, 22.5, 81.5))
  g.append(lantern(1.35, 5), lantern(3.3, 9), lantern(5.25, 5), rack(0.08, 6.6, 0.55, 1.7))
  return g
}

/** Tên dự án phát sáng trên tường. */
export function sign(name) {
  const [x, y] = at(0.35, 0, 66)
  const long = name.length > 11
  const text = (cls) => {
    const node = el('text', { class: cls, transform: `matrix(1 .5 0 1 ${x} ${y})`, 'font-size': long ? 15 : 21 })
    node.textContent = name.length > 17 ? `${name.slice(0, 16)}…` : name
    return node
  }
  return el('g', {}, text('sign haze'), text('sign'))
}

/** Màn hình lớn: mỗi cột một trạng thái, mỗi thẻ một việc. */
const COLUMNS = [['needs-you'], ['in-progress', 'waiting'], ['planned'], ['done']]
export function board(tasks) {
  const g = el('g')
  COLUMNS.forEach((statuses, c) => {
    const x = 5.8 + c * 1.09
    g.append(onRight(`bar ${statuses[0]}`, x, 0.92, 75, 77))
    tasks.filter((task) => statuses.includes(task.status)).slice(0, 5).forEach((task, i) => {
      const z = 63.5 - i * 9.7
      g.append(onRight(`tile ${task.status}`, x, 0.92, z, z + 8), onRight('ink', x + 0.1, 0.6, z + 4.6, z + 5.8), onRight('ink', x + 0.1, 0.36, z + 2.2, z + 3.4))
    })
  })
  return g
}

/** Cửu Long Đỉnh: vành sáng quanh chân đỉnh chia đoạn theo việc, số trên đỉnh là việc đã xong trên tổng số việc. */
export function core(tasks) {
  const counted = tasks.filter((task) => task.status !== 'cancelled')
  const total = counted.length
  const done = counted.filter((task) => task.status === 'done').length
  const [x, y] = at(CORE.x, CORE.y)
  const oval = 'M-28 0a28 14 0 1 1 56 0a28 14 0 1 1-56 0'
  const g = el('g', { class: 'core', transform: `translate(${x} ${y})` }, el('ellipse', { class: 'core-spill', rx: 46, ry: 23 }), path(oval, 'orbit'))
  const span = 100 / Math.max(total, 1)
  counted.forEach((task, i) => g.append(path(oval, `arc ${task.status}`, { pathLength: 100, 'stroke-dasharray': `${span - Math.min(3, span * 0.3)} 400`, 'stroke-dashoffset': -i * span })))
  g.append(
    path('M-12-7l-3 11h5l3-9zM12-7l3 11h-5l-3-9zM-2.500-4v11h5v-11z', 'pot-leg'),
    path('M-17-24q-9 1-8-8 4 4 9 3M17-24q9 1 8-8-4 4-9 3', 'pot-ear'),
    path('M-18-25q-3 23 18 23t18-23z', 'pot'), path('M-17-18q17 8 34 0', 'pot-band'),
    el('ellipse', { class: 'pot-lip', cy: -25, rx: 19, ry: 7.500 }), el('ellipse', { class: 'pot-fire', cy: -25, rx: 14.500, ry: 5 }),
    el('circle', { class: 'puff', cx: -4, cy: -29, r: 4.500 }), el('circle', { class: 'puff puff-b', cx: 5, cy: -29, r: 3.500 }))
  if (total) {
    const label = el('text', { class: 'core-count', y: -7 })
    label.textContent = `${done}/${total}`
    g.append(label)
  }
  return g
}

/** Mỗi worker đang chạy là một âm binh lơ lửng quanh đỉnh. */
export function ghosts(workers) {
  const [x, y] = at(CORE.x, CORE.y)
  const g = el('g')
  ;[[41, -23], [-44, 4], [46, 7], [-20, -42]].slice(0, workers.length).forEach(([dx, dy], i) => {
    const ghost = el('g', { class: `ghost${workers[i].stalled ? ' stalled' : ''}` },
      path('M-9 9v-9a9 9 0 0 1 18 0v9l-3-2.500-3 2.500-3-2.500-3 2.500-3-2.500z', 'ghost-body'),
      path('M-3.200-1v.1M3.200-1v.1', 'ghost-eye'), path('M-1.500 3q1.500 1.500 3 0', 'mouth'), path('M-2.500-12h5v8h-5z', 'ghost-charm'))
    ghost.style.animationDelay = `${-i * 0.9}s`
    g.append(el('g', { transform: `translate(${x + dx} ${y + dy})` }, ghost))
  })
  return g
}

/** Rùa trắng nằm chơi ở lối đi. Chỉ để vui, không mang nghĩa gì. */
export function turtle() {
  const [x, y] = at(10.05, 1.1)
  return el('g', { transform: `translate(${x} ${y})` }, el('g', { class: 'turtle' },
    el('ellipse', { class: 'shadow', cy: 2, rx: 12, ry: 5 }), path('M-7 1.500l-3 2.500M6 2l2.500 2.500', 'turtle-leg'), el('g', { class: 'turtle-head' }, el('ellipse', { cx: -11.500, cy: -3.500, rx: 4, ry: 3.300 }), path('M-13-4.300v.1', 'ghost-eye')),
    path('M-9.500 1.500q0-11.500 9.500-11.500t9.500 11.500q-9.500 3-19 0z', 'turtle-shell'), path('M-4.500-7.500l2 4-3.500 5.500M4.500-7.500l-2 4 3.500 5.500M-2.500-3.500h5', 'turtle-line')))
}

/** Quãng đường qua các điểm trên sàn, đổi thành khung hình chỉ dùng transform để máy chạy nhẹ. */
export function glide(points) {
  const spots = points.map((point) => at(...point))
  const marks = [0]
  for (let i = 1; i < spots.length; i++) marks.push(marks[i - 1] + Math.hypot(spots[i][0] - spots[i - 1][0], spots[i][1] - spots[i - 1][1]))
  const length = marks.at(-1) || 1
  return { length, frames: spots.map(([x, y], i) => ({ offset: marks[i] / length, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` })) }
}

/** Dây dưới sàn nối bàn về đỉnh. Đom đóm chỉ bay khi bot ở bàn đó đang làm. */
export function trace(seat, i) {
  const { x, y } = seat
  const gap = i * 0.085
  const points = y > 6.5
    ? [[x + 0.5, y + 0.4], [x + 0.5, 8.1 + gap * 0.4], [CORE.x - 0.6, 8.1 + gap * 0.4]]
    : [[x + 0.5, y + 0.4], [x + 0.5, y + 1.05 + gap], [9.95 + gap, y + 1.05 + gap], [9.95 + gap, CORE.y], [CORE.x + 0.6, CORE.y]]
  const fly = el('g', { class: 'fly' }, el('ellipse', { rx: 9, ry: 5.500, class: 'fly-glow' }), el('ellipse', { rx: 3.200, ry: 2.200, class: 'fly-core' }))
  const node = el('g', { class: 'trace' }, line('wire-off', ...points), fly)
  node.style.setProperty('--role', seat.light)
  return { node, fly, ...glide(points) }
}

/** Nhân vật, chân đặt ở (0,0). Ngoại hình theo mô tả trong truyện, xem bảng trong README. */
export function figure(look, walking = false) {
  const extras = look.extra.split(' ')
  const has = (what) => extras.includes(what)
  const g = el('g', { class: walking ? 'figure walking' : 'figure' })
  if (walking) g.append(el('ellipse', { class: 'shadow', cx: 0, cy: 1, rx: 11, ry: 4.500 }), path('M-3.500-13V0', 'leg leg-a'), path('M3.500-13V0', 'leg leg-b'))
  if (has('long')) g.append(path('M-9.500-37q-2 15 1 19h17q3-4 1-19z', '', { fill: look.hair }))
  g.append(path(has('round') ? 'M-14-10q-1.500-17 14-17t14 17q-14 6-28 0z' : has('big') ? 'M-14-11q-1-17 14-17t14 17q-14 4-28 0z' : 'M-10.500-11q-.5-16 10.500-16t10.500 16q-10 4-21 0z', '', { fill: look.shirt }))
  if (has('dragon')) g.append(path('M-7-13q-1-7 4-7t3 4q-2 2-4 .5M0-16q5 1 6-5l2 1.500M6-21l-2.500-1', 'gold-line'))
  if (has('robe')) g.append(path('M-5.500-26.500 1-17M5.500-26.500-3-14', 'collar'))
  if (has('beads')) g.append(path('M-7-24.500q7 13 14 0', 'beads'))
  if (has('tau')) g.append(path('M0-25.500v15.500M-3-21.500h6M-3-17.500h6M-3-13.500h6', 'frog'), path('M-4.500-26q4.500 2.500 9 0', 'collar'))
  if (has('kaki')) g.append(path('M-7-20h4.500v4.500h-4.500zM2.500-20h4.500v4.500h-4.500zM0-23v13', 'seam'), path('M-5-26.500l5 4.500 5-4.500', 'collar'))
  if (has('baba')) g.append(path('M0-22v12M-2-17.500h4M-2-13.500h4', 'frog'), path('M-7-25.500q7 5 14 0l-1.500 4q-5.500 3-11 0z', 'rag'), path('M-3.500-23.500l-.5 3.500M0-23v3.500M3.500-23.500l.5 3.500', 'check'))
  const hand = has('gold') ? 'gold-hand' : 'skin'
  const arms = el('g', { class: 'arms' })
  for (const side of [-1, 1]) arms.append(el('g', { class: side < 0 ? 'arm-l' : 'arm-r' }, path(`M${side * 9}-20L${side * 8}-12`, 'sleeve', { stroke: look.shirt }), el('circle', { cx: side * 7.500, cy: -10.500, r: has('gold') ? 3 : 2.500, class: hand })))
  g.append(arms)
  const head = el('g', { class: 'head' },
    el('circle', { cx: 0, cy: -36, r: 9.500, class: 'skin' }),
    path('M-10.800-35a1.800 1.800 0 0 1 3.600 0a1.800 1.800 0 0 1-3.600 0M7.200-35a1.800 1.800 0 0 1 3.600 0a1.800 1.800 0 0 1-3.600 0', 'skin'))
  if (!has('bald')) head.append(path('M-10-35q-1.500-12 10-12t10 12q-1.500-3-3.500-5.500-6 2.500-13 .5-2.500 2-3.500 5z', '', { fill: look.hair }))
  else head.append(path('M-4.500-42.500q2-1.700 4.500-1.700', 'shine'))
  head.append(
    path('M-4.800-34.500a1.300 1.700 0 1 0 2.600 0a1.300 1.700 0 1 0-2.600 0M2.200-34.500a1.300 1.700 0 1 0 2.600 0a1.300 1.700 0 1 0-2.600 0', 'eyes'),
    path('M-2-31q2 1.800 4 0', has('lady') ? 'mouth lips' : 'mouth'))
  if (has('lady')) head.append(path('M-5-36l-2-1.400M-4-36.600l-1.300-1.700M5-36l2-1.400M4-36.600l1.300-1.700', 'lash'), el('circle', { cx: -6, cy: -31.500, r: 1.700, class: 'blush' }), el('circle', { cx: 6, cy: -31.500, r: 1.700, class: 'blush' }))
  if (has('brows')) head.append(path('M-6.300-37.600l4 1M6.300-37.600l-4 1', has('white') ? 'brow white hat' : 'brow'))
  if (has('chin')) head.append(path('M-1.800-28.600h3.600L0-23.500z', '', { fill: look.hair }), path('M0-32q-2.500-.8-4.500 1.800M0-32q2.500-.8 4.500 1.800', 'brow'))
  if (has('crown')) head.append(el('g', { class: 'hat' }, path('M-6-44.500l-2.500-8 4.500 3.500 4-6 4 6 4.500-3.500-2.500 8q-6-2-12 0z', 'crown'), el('circle', { cy: -47.500, r: 1.500, fill: '#e5402f' })))
  if (has('spiky')) head.append(path('M-10.500-38l-2-6 4 1.500-.5-6 4.500 3 1.500-6 3.500 5 4-4.500.5 5.500 5-2-1.500 5 2 4.500q-10-6-21 0z', '', { fill: look.hair }))
  if (has('longbeard')) head.append(path('M-9-33q0 18 9 21 9-3 9-21-2 4.500-5 3.400-2-1.600-4 0-2-1.600-4 0-3 1.100-5-3.400z', has('white') ? 'beard' : 'beard dark'), path('M-1.800-28.500q1.800 1.500 3.600 0', 'mouth'))
  if (has('shades')) head.append(path('M-7.600-34.500a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0M.6-34.500a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0M-.6-35h1.200', 'shades'), path('M-5.800-35.800l1.300-1M2.400-35.800l1.300-1', 'glint'))
  if (has('fedora')) head.append(el('g', { class: 'hat' }, path('M-15-40.500q15-6 30 0-15 5.500-30 0z', 'felt'), path('M-9.500-41.500q-.5-11.500 4.500-12 2.500 1.800 5 1.800t5-1.800q5 .5 4.500 12-9.500-3-19 0z', 'felt'), path('M-9.500-43q9.500-3 19 0', 'band')))
  if (has('skullcap')) head.append(el('g', { class: 'hat' }, path('M-10.200-39.500q-.5-10.500 10.200-10.500t10.200 10.500q-10.200-4.500-20.400 0z', 'cap'), path('M-10-40q10-4.500 20 0', 'trim'), el('circle', { cy: -50.500, r: 2, fill: '#e5402f' })))
  if (has('doll')) head.append(path('M-2.700-30.500v3.800M2.700-30.500v3.800', 'joint'))
  if (has('toad')) head.append(el('g', { class: 'hat' }, path('M-6.500-46q0-6.500 6.500-6.500t6.500 6.500q-6.500 2.500-13 0z', 'toad'), el('circle', { cx: -3.400, cy: -52.500, r: 2, class: 'toad' }), el('circle', { cx: 3.400, cy: -52.500, r: 2, class: 'toad' }), path('M-3.400-52.800v.1M3.400-52.800v.1', 'dot'), path('M-3-48.500q3 1.500 6 0', 'joint')))
  if (has('papermask')) head.append(el('g', { class: 'hat' }, el('g', { transform: 'rotate(16 4 -46)' }, path('M-3.500-51.500q7.500-3 15 0 .5 10-7.500 12-8-2-7.500-12z', 'paper'), path('M-.5-47.500l3-.6M5.500-48.100l3 .6', 'slit'), path('M2.500-43.500h3', 'red'))))
  if (has('khanran')) head.append(el('g', { class: 'hat' }, path('M-10.600-36.500q-1-13.500 10.600-13.500t10.600 13.500q-10.600-7-21.200 0z', 'rag'), path('M-9.700-42q9.700-6 19.400 0M-7-46.500q7-3.500 14 0M-5-49v7M0-50v7.500M5-49v7', 'check'), path('M9.500-40l5.500-2.500-1 6z', 'rag')))
  if (has('rat')) head.append(el('g', { class: 'hat' }, el('g', { transform: 'scale(-1 1)' }, path('M9-24q0-5.500 5-5.500 2.500-3 5 .5 1.500 2.500-1 3.500 0 2-2 2z', 'rat'), el('circle', { cx: 14.800, cy: -29.500, r: 1.500, class: 'ear' }), path('M17.600-27.600v.1', 'dot'), path('M9-24.500q-3.500.5-3 3.500', 'tail'))))
  head.append(path('M.8-30.300q.4 3.600 2.300 3.300t1.300-3.900z', 'tongue'))
  g.append(head)
  return g
}

const faces = new Map()
export function avatar(name) {
  const look = lookOf(name)
  if (!faces.has(look)) faces.set(look, el('svg', { viewBox: '-16 -57 32 32', class: 'avatar', 'aria-hidden': 'true' }, figure(look)))
  return faces.get(look).cloneNode(true)
}

function prop(kind, x, y) {
  const z = 18
  const g = el('g', { class: 'prop' })
  const [px, py] = at(x, y, z)
  if (kind === 'gourd') g.append(path(`M${px} ${py + 1}a5.500 5 0 1 1 .1 0M${px} ${py - 8}a3.500 3.300 0 1 1 .1 0`, 'gourd'), path(`M${px - 3.500} ${py - 8.500}h7`, 'cord'), path(`M${px} ${py - 14.500}v-2.500`, 'gourd-cap'))
  if (kind === 'scroll') g.append(flat('paper', x - 0.28, y - 0.18, 0.5, 0.34, z + 1), line('roll', [x - 0.3, y - 0.2, z + 2], [x - 0.3, y + 0.18, z + 2]), line('roll', [x + 0.24, y - 0.2, z + 2], [x + 0.24, y + 0.18, z + 2]))
  if (kind === 'ruler') g.append(flat('ruler', x - 0.34, y - 0.08, 0.68, 0.16, z + 1), lines('ruler-mark', [-0.2, -0.05, 0.1, 0.24].map((d) => [[x + d, y - 0.08, z + 1], [x + d, y + 0.02, z + 1]])))
  if (kind === 'needles') g.append(solid('kit', x - 0.24, y - 0.16, 0.46, 0.32, z, z + 3.500), path(`M${px - 4} ${py - 3}v-8M${px} ${py - 2}v-9M${px + 4} ${py - 3}v-8`, 'needle'))
  if (kind === 'books') g.append(solid('book-a', x - 0.25, y - 0.18, 0.5, 0.36, z, z + 4), solid('book-b', x - 0.22, y - 0.16, 0.46, 0.34, z + 4, z + 7))
  if (kind === 'swatches') ['#ef86ff', '#ffd24d', '#35d3e6'].forEach((fill, i) => { const card = flat('', x - 0.28 + i * 0.17, y - 0.18, 0.15, 0.36, z + 0.5 + i * 0.3); card.setAttribute('fill', fill); g.append(card) })
  if (kind === 'mug') g.append(path(`M${px - 3.500} ${py - 7}v6q3.500 2.500 7 0v-6z`, 'mug'), el('ellipse', { cx: px, cy: py - 7, rx: 3.500, ry: 1.600, class: 'coffee' }), path(`M${px + 3.500} ${py - 5.500}q3.500 0 0 3.500`, 'mug-handle'))
  if (kind === 'bulb') g.append(el('circle', { cx: px, cy: py - 8, r: 4.500, class: 'bulb' }), path(`M${px - 2} ${py - 4}h4v3.500h-4z`, 'bulb-base'))
  return g
}

/** Hình vẽ trên lá bùa, trong khung 26x26 theo đúng việc của từng vai. */
const HOLO = {
  manager: 'M13 4v6M5 16v-3h16v3M13 10v6M2.500 16h5v5h-5zM10.500 16h5v5h-5zM18.500 16h5v5h-5z',
  ba: 'M4 5h10M4 9h17M4 13h14M4 17h18M4 21h9',
  designer: 'M4 5h9v9H4zM16.500 9.500a4 4 0 1 0 8 0a4 4 0 1 0-8 0M5 21.500l5-5 4 4 5-6 4 7',
  ideas: 'M13 3v3M4.500 7l2 2M21.500 7l-2 2M9.500 18q-3-3-3-6a6.500 6.500 0 0 1 13 0q0 3-3 6zM10.500 21.500h5',
  devlead: 'M5 5v16M5 9q9 0 9 6v6M5 6h11q5 0 5 5v10M3 21h4M12 21h4M19 21h4',
  developer: 'M8 7l-5 6 5 6M18 7l5 6-5 6M15 5l-4 16',
  docs: 'M3 5h9v16H3zM14 5h9v16h-9M5.500 9h4M5.500 13h4M16.500 9h4M16.500 13h4M16.500 17h4',
  qa: 'M3 7l2.500 2.500L10 4.500M13 7h10M3 14l2.500 2.500 4.500-5M13 14h10M3 21l2.500 2.500 4.500-5M13 21h7'
}

/** Đôi tay gõ phím, vẽ đè lên mặt bàn để không bị khuất. Khuỷu tay đứng yên, cẳng tay nhấc lên hạ xuống. */
function typing(look) {
  const gold = look.extra.includes('gold')
  const arm = (side, shoulder, elbow, hand) => {
    const upper = `M${shoulder}L${elbow}`
    const fore = `M${elbow}L${hand}`
    const [cx, cy] = hand.split(' ')
    return el('g', { class: `limb-${side}` }, path(upper, 'cuff'), path(upper, 'sleeve', { stroke: look.shirt }),
      el('g', { class: `fore fore-${side}` }, path(fore, 'cuff'), path(fore, 'sleeve', { stroke: look.shirt }), path(`M${cx - 2.200} ${+cy + 2}v2M${cx} ${+cy + 2.600}v2M${+cx + 2.200} ${+cy + 2}v2`, gold ? 'fingers gold' : 'fingers'), el('circle', { cx, cy, r: 3.400, class: gold ? 'gold-hand' : 'skin fist' })))
  }
  return el('g', { class: 'hands' }, arm('l', '-9 -20', '-15 -13', '-7 -14.500'), arm('r', '9 -20', '14 -11', '4 -9.500'))
}

/** Một bàn có người ngồi. Trạng thái nằm ở class của nhóm, nên đổi trạng thái không phải vẽ lại. */
export function desk(look, name, i) {
  const { x, y } = look
  const [fx, fy] = at(x, y - 0.72)
  const [mx, my] = at(x + 0.28, y + 0.12, 18)
  const [cx, cy] = at(x, y)
  const [hx, hy] = at(x, y - 0.72, 58)
  const [px, py] = at(x - 0.6, y - 0.1, 18)
  const [sx, sy] = at(x - 1.12, y - 0.1, 61)
  const role = name.toLowerCase()
  const floor = cy + 3
  const g = el('g', { class: 'desk' },
    el('linearGradient', { id: `beam-${i}`, x1: 0, y1: 1, x2: 0, y2: 0 }, ...stops(['0', 'beam-a'], ['1', 'beam-b'])),
    shadow(x + 0.1, y + 0.15, 42, 20),
    el('ellipse', { class: 'wave', cx, cy: floor, rx: 50, ry: 25 }),
    el('ellipse', { class: 'halo', cx, cy: floor, rx: 50, ry: 25 }),
    path(`M${cx - 50} ${floor}a50 25 0 0 0 100 0L${cx + 24} ${floor - 122}h-36z`, 'beam', { fill: `url(#beam-${i})` }),
    el('g', { class: 'sitter', transform: `translate(${fx} ${fy + 3})` }, path('M-10-13v-16q10-7 20 0v16z', 'chair'), path('M-10-13v-16q10-7 20 0v16', 'chair-line'), figure(look)),
    solid('body', x - 0.9, y - 0.34, 1.8, 0.68, 0, 14),
    solid('top', x - 1.05, y - 0.48, 2.1, 0.96, 14.500, 18),
    line('strip', [x - 1.05, y + 0.48, 14], [x + 1.05, y + 0.48, 14], [x + 1.05, y - 0.48, 14]),
    el('g', { class: 'clutter' }, prop(look.prop, x + 0.84, y - 0.05), el('g', { class: 'keyboard' }, solid('board', x, y - 0.46, 0.72, 0.34, 18, 19.500),
      many('keys', [0, 1, 2].flatMap((row) => [0, 1, 2, 3, 4].map((k) => { const [a, b] = [x + 0.05 + k * 0.128, y - 0.43 + row * 0.1]; return [[a, b, 19.500], [a + 0.1, b, 19.500], [a + 0.1, b + 0.07, 19.500], [a, b + 0.07, 19.500]] }))),
      flat('press press-l', x + 0.05, y - 0.43, 0.23, 0.28, 19.500), flat('press press-r', x + 0.43, y - 0.43, 0.23, 0.28, 19.500)),
    el('g', { class: 'screen-side' }, path(`M${mx - 9.500} ${my - 11}l17 8.500v11l-17-8.500z`, 'laptop'), path(`M${mx - 9.500} ${my - 11}l17 8.500`, 'rim'),
      el('ellipse', { class: 'logo', cx: mx - 1, cy: my - 1.500, rx: 1.600, ry: 1.900 }))),
    el('g', { class: 'typing', transform: `translate(${fx} ${fy + 3})` }, path('M12-13l5-3M13-8h6M9-16l2-5', 'bam'), typing(look), ...['a', 'b', 'c'].map((one) => path('M-1-13.500h5.500v5h-5.500z', `cap-off cap-${one}`))),
    el('ellipse', { class: 'puck', cx: px, cy: py, rx: 5.500, ry: 2.800 }),
    el('g', { class: 'holo' },
      path(`M${px - 3} ${py}L${sx} ${sy + 28}l28 14L${px + 3} ${py}z`, 'holo-cone'),
      el('g', { transform: `matrix(1 .5 0 1 ${sx} ${sy})` }, el('g', { class: 'charm' },
        path('M1-5h26v35h-26z', 'paper-charm'), path('M4-2h20M4 27h20', 'charm-rule'), path(HOLO[role] ?? HOLO.ba, 'glyph', { transform: 'translate(3.400 2.200) scale(.82)' })))),
    el('g', { class: 'work', transform: `translate(${hx} ${hy - 18})` }, el('g', { class: 'spell' },
      path('M-13-18h26v35h-26z', 'paper-charm'), path('M-10-15h20M-10 14h20', 'charm-rule'), path(HOLO[role] ?? HOLO.ba, 'glyph', { transform: 'translate(-10.600 -10.800) scale(.82)' }))),
    path(`M${hx + 10} ${hy + 8}h4l-4 5h4M${hx + 17} ${hy}h5l-5 6h5M${hx + 25} ${hy - 9}h6l-6 7h6`, 'snore'), path(`M${hx + 13} ${hy + 8}q-4 6 0 7t0-7z`, 'sweat'),
    el('g', { class: 'alert', transform: `translate(${hx + 15} ${hy})` }, path('M-8-9q0-5 5-5h7q5 0 5 5v6q0 5-5 5h-5l-6 5 1-6q-2-1-2-4z'), path('M.5-11v5.500M.5-2.500v.1', 'mark')))
  g.style.setProperty('--role', look.light)
  g.style.setProperty('--i', String(i))
  return g
}
/** Bảng tên gắn ở mặt trước bàn, để không che người ngồi hàng dưới. */
export const plateAt = ({ x, y }) => at(x + 0.5, y + 0.48, 5)

/** Hạc giấy chở câu hỏi hoặc câu trả lời, bay vòng cung sang bàn người nhận. */
export function crane(from, to, color) {
  const [ax, ay] = at(from.x, from.y - 0.7, 64)
  const [bx, by] = at(to.x, to.y - 0.7, 64)
  const [cx, cy] = at(to.x, to.y)
  const far = Math.hypot(bx - ax, by - ay)
  const lift = 34 + far * 0.14
  const frames = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    return { transform: `translate(${(ax + (bx - ax) * t).toFixed(1)}px, ${(ay + (by - ay) * t - 4 * lift * t * (1 - t)).toFixed(1)}px)` }
  })
  const bird = el('g', { class: 'crane' }, el('g', { transform: `scale(${bx < ax ? -1.3 : 1.3} 1.3)` }, path('M-13 3L1 0 9-8l5 2-4 1-4 8-6 4z', 'crane-body'), path('M-2 0L-8-14 5-1z', 'crane-wing')))
  const ripple = el('ellipse', { class: 'ripple', cx, cy: cy + 3, rx: 50, ry: 25 })
  const node = el('g', { class: 'mail' }, ripple, bird)
  node.style.setProperty('--role', color)
  return { node, bird, ripple, frames, far }
}

/** Vài ngôi sao bắn ra khi bot vừa xong việc. */
export function stars({ x, y }) {
  const [cx, cy] = at(x, y - 0.72, 50)
  return el('g', { transform: `translate(${cx} ${cy})` }, ...[0, 1, 2, 3, 4].map(() => path('M0-5l1.500 3.500L5 0 1.500 1.500 0 5l-1.500-3.500L-5 0l3.500-1.500z', 'star')))
}

/** Đường đi giữa hai bàn, men theo lối đi giữa các dãy thay vì xuyên qua bàn. */
export const doorstep = (to) => [Math.min(to.x + 1.45, WIDE - 0.4), to.y - 0.6]
export function route(from, to) {
  const start = [from.x, from.y - 1.15]
  const end = doorstep(to)
  const down = to.y > from.y
  const aisle = down ? from.y + 1.45 : start[1]
  const steps = down ? [start, [from.x + 1.55, start[1]], [from.x + 1.55, aisle], [end[0], aisle], end] : [start, [end[0], aisle], end]
  return steps.map(([x, y]) => [Math.min(Math.max(x, 0.5), WIDE - 0.4), Math.min(Math.max(y, 0.6), DEEP - 0.4)])
}
