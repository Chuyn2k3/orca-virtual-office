// Vẽ phòng làm việc nhìn nghiêng. Sàn tính bằng ô (x sang phải, y về phía người xem), z là chiều cao tính bằng px.
const NS = 'http://www.w3.org/2000/svg'
const CELL = 26
const WIDE = 10.6
const DEEP = 8.6
const WALL = 84
const LEFT = DEEP * CELL + 6
const TOP = WALL + 8
export const VIEW = { width: (WIDE + DEEP) * CELL + 12, height: TOP + ((WIDE + DEEP) * CELL) / 2 + 14 }

/** Các hàng so le để bảng tên hàng trên không đè lên mặt người hàng dưới. */
const SEATS = {
  manager: { x: 2, y: 1.7, shirt: '#33518f', hair: '#2b2a33', extra: 'tie', prop: 'papers' },
  ba: { x: 5.2, y: 1.7, shirt: '#8a5bb8', hair: '#5b3426', extra: 'long glasses', prop: 'papers' },
  designer: { x: 8.4, y: 1.7, shirt: '#e0668f', hair: '#2a2028', extra: 'long beret', prop: 'swatches' },
  ideas: { x: 2.5, y: 4.6, shirt: '#f0b429', hair: '#a4512c', extra: 'curls', prop: 'bulb' },
  devlead: { x: 5.7, y: 4.6, shirt: '#1c7c8c', hair: '#231f28', extra: 'headset', prop: 'mug' },
  developer: { x: 8.9, y: 4.6, shirt: '#2f9a68', hair: '#74492c', extra: 'hood', prop: 'mug' },
  docs: { x: 3, y: 7.4, shirt: '#6d7a8c', hair: '#d8c08d', extra: 'glasses', prop: 'books' },
  qa: { x: 6.2, y: 7.4, shirt: '#d9762b', hair: '#322b36', extra: 'cap', prop: 'phone' }
}
const GUEST = { shirt: '#5f8f9f', hair: '#3a3238', extra: '', prop: 'mug' }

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

function plant(x, y, big = false) {
  const [px, py] = at(x + 0.28, y + 0.28, 13)
  const leaf = (dx, dy, bend, cls) => path(`M${px} ${py}Q${px + dx * bend} ${py + dy * 0.4} ${px + dx} ${py + dy}Q${px + dx * 0.2} ${py + dy * 0.75} ${px} ${py}`, cls)
  const g = el('g', {}, shadow(x + 0.4, y + 0.4, 16), solid('pot', x, y, 0.56, 0.56, 0, 13))
  const tall = big ? 1.35 : 1
  for (const [dx, dy, bend, cls] of [[-17, -20, 1, 'leaf dark'], [17, -21, 1, 'leaf dark'], [-9, -31, 1.2, 'leaf'], [10, -30, 1.2, 'leaf'], [-20, -9, 0.7, 'leaf'], [20, -10, 0.7, 'leaf'], [0, -36, 6, 'leaf dark']]) g.append(leaf(dx * tall, dy * tall, bend, cls))
  return g
}

function shelf(x, y, w, d) {
  const g = el('g', {}, shadow(x + 0.5, y + d / 2, 34), solid('oak', x, y, w, d, 0, 46))
  const colors = ['#c65a4a', '#e6b450', '#4d86a8', '#7aa874', '#8b6aa8', '#e9e2d2']
  for (const z of [4, 18, 32]) {
    g.append(face('hollow', [x + w, y + 0.1, z], [x + w, y + d - 0.1, z], [x + w, y + d - 0.1, z + 11], [x + w, y + 0.1, z + 11]))
    for (let i = 0; i < 8; i++) {
      const from = y + 0.16 + i * ((d - 0.4) / 8)
      const book = face('', [x + w, from, z], [x + w, from + 0.15, z], [x + w, from + 0.15, z + 7 + ((i * 5 + z) % 4)], [x + w, from, z + 7 + ((i * 5 + z) % 4)])
      book.setAttribute('fill', colors[(i * 3 + z) % colors.length])
      g.append(book)
    }
  }
  return g
}

/** Vỏ phòng: tường, cửa sổ theo giờ thật, sàn gỗ, thảm từng nhóm, bảng việc. */
export function shell(hour) {
  const time = hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'dusk' : 'night'
  const g = el('g', { class: `shell ${time}` })
  const stops = (id, cls) => el('radialGradient', { id }, el('stop', { offset: '0', class: `${cls} s0` }), el('stop', { offset: '.6', class: `${cls} s1` }), el('stop', { offset: '1', class: `${cls} s2` }))
  g.append(el('defs', {}, stops('glow', 'warm'), stops('amber', 'late')))
  g.append(onLeft('wall-l', 0, DEEP, 0, WALL), onRight('wall-r', 0, WIDE, 0, WALL))
  g.append(face('slab-l', [0, DEEP, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -9], [0, DEEP, -9]), face('slab-r', [WIDE, 0, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -9], [WIDE, 0, -9]))
  g.append(flat('floor', 0, 0, WIDE, DEEP))
  for (let i = 0; i * 0.43 < DEEP - 0.01; i++) {
    if (i % 2) g.append(flat('plank', 0, i * 0.43, WIDE, 0.43))
    const seam = ((i * 37) % 80) / 10 + 1
    g.append(flat('seam', seam, i * 0.43, 0.035, 0.43))
  }
  g.append(onLeft('skirt', 0, DEEP, 0, 5), onRight('skirt skirt-r', 0, WIDE, 0, 5))
  for (const y of [0.9, 3.5, 6.1]) {
    g.append(onLeft('frame', y - 0.1, 1.9, 26, 72), onLeft('sky', y, 0.8, 29, 69), onLeft('sky', y + 0.9, 0.8, 29, 69))
    if (time !== 'night') g.append(face('sun', [0.5, y + 0.3], [2.9, y + 1.1], [2.9, y + 2.7], [0.5, y + 1.9]))
  }
  g.append(flat('rug plan', 3.6, 0.75, 6.3, 2.3), flat('rug dev', 4.1, 3.65, 6.2, 2.3), flat('rug check', 1.6, 6.45, 6, 1.95))
  g.append(onRight('board-frame', 5.5, 4.7, 27, 77), onRight('board', 5.62, 4.46, 29.5, 74.5))
  g.append(plant(9.85, 0.2, true), shelf(0.08, 6.5, 0.5, 1.9), plant(9.8, 7.8))
  return g
}

/** Tên dự án viết trên tường. */
export function sign(name) {
  const [x, y] = at(0.35, 0, 61)
  const long = name.length > 11
  const text = el('text', { class: 'sign', transform: `matrix(1 .5 0 1 ${x} ${y})`, 'font-size': long ? 15 : 21 })
  text.textContent = name.length > 17 ? `${name.slice(0, 16)}…` : name
  return text
}

/** Mỗi việc một tờ giấy trên bảng, màu theo trạng thái. */
export function stickies(tasks) {
  const g = el('g')
  tasks.slice(0, 12).forEach((task, i) => {
    const x = 5.8 + (i % 6) * 0.72
    const z = i < 6 ? 54 : 33
    g.append(onRight(`note ${task.status}`, x, 0.56, z, z + 16), onRight('ink', x + 0.1, 0.36, z + 10, z + 11.200), onRight('ink', x + 0.1, 0.26, z + 6.500, z + 7.700))
  })
  return g
}

/** Nhân vật, chân đặt ở (0,0). */
export function figure(look, walking = false) {
  const has = (what) => look.extra.includes(what)
  const g = el('g', { class: walking ? 'figure walking' : 'figure' })
  if (walking) g.append(el('ellipse', { class: 'shadow', cx: 0, cy: 1, rx: 11, ry: 4.500 }), path('M-3.500-13V0', 'leg leg-a'), path('M3.500-13V0', 'leg leg-b'))
  if (has('long')) g.append(path('M-9.500-37q-2 15 1 19h17q3-4 1-19z', '', { fill: look.hair }))
  g.append(path('M-10.500-11q-.5-16 10.500-16t10.500 16q-10 4-21 0z', '', { fill: look.shirt }))
  if (has('hood')) g.append(path('M-8-24q8 7 16 0l1 5q-9 6-18 0z', '', { fill: '#227a50' }))
  if (has('tie')) g.append(path('M-4.500-26.500 0-21l4.500-5.500z', '', { fill: '#fff' }), path('M0-23l2 2.500-2 9-2-9z', '', { fill: '#d0453e' }))
  for (const side of [-1, 1]) g.append(el('g', { class: side < 0 ? 'arm arm-l' : 'arm arm-r' }, path(`M${side * 9}-20L${side * 8}-12`, 'sleeve', { stroke: look.shirt }), el('circle', { cx: side * 7.500, cy: -10.500, r: 2.500, class: 'skin' })))
  const head = el('g', { class: 'head' },
    el('circle', { cx: 0, cy: -36, r: 9.500, class: 'skin' }),
    el('circle', { cx: -9, cy: -35, r: 1.800, class: 'skin' }), el('circle', { cx: 9, cy: -35, r: 1.800, class: 'skin' }),
    path('M-10-35q-1.500-12 10-12t10 12q-1.500-3-3.500-5.500-6 2.500-13 .5-2.500 2-3.500 5z', '', { fill: look.hair }),
    el('g', { class: 'eyes' }, el('ellipse', { cx: -3.500, cy: -34.500, rx: 1.300, ry: 1.700 }), el('ellipse', { cx: 3.500, cy: -34.500, rx: 1.300, ry: 1.700 })),
    el('circle', { cx: -6, cy: -31.500, r: 1.500, class: 'blush' }), el('circle', { cx: 6, cy: -31.500, r: 1.500, class: 'blush' }),
    path('M-2-31q2 1.800 4 0', 'mouth'))
  if (has('glasses')) head.append(path('M-6.700-34.500a3.100 3.100 0 1 0 6.200 0a3.100 3.100 0 1 0-6.200 0M.5-34.500a3.100 3.100 0 1 0 6.200 0a3.100 3.100 0 1 0-6.200 0M-.5-34.500h1', 'wire'))
  if (has('beret')) head.append(path('M-10.500-41q1-9 12-8.500t9.500 7.500q-10 3-21.500 1z', '', { fill: '#b23a48' }), path('M1-49.500v-3', 'wire'))
  if (has('headset')) head.append(path('M-9.800-36a9.800 10.800 0 0 1 19.600 0', 'band'), el('rect', { x: -12, y: -38.500, width: 4.200, height: 7, rx: 2, class: 'pad' }), el('rect', { x: 7.800, y: -38.500, width: 4.200, height: 7, rx: 2, class: 'pad' }))
  if (has('cap')) head.append(path('M-10-38.500q0-10 10-10t10 10l6 1.500q-13 1.200-26-1.500z', '', { fill: '#2d6f8e' }))
  if (has('curls')) for (const [cx, cy, r] of [[-7, -43, 4], [-1.500, -46.500, 4.500], [5, -44.500, 4.200], [9, -40, 3]]) head.append(el('circle', { cx, cy, r, fill: look.hair }))
  g.append(head)
  return g
}

export function avatar(name) {
  const svg = el('svg', { viewBox: '-14 -52 28 28', class: 'avatar', 'aria-hidden': 'true' })
  svg.append(figure(lookOf(name)))
  return svg
}

function prop(kind, x, y) {
  const z = 18
  const g = el('g', { class: 'prop' })
  const [px, py] = at(x, y, z)
  if (kind === 'papers') g.append(flat('paper', x - 0.22, y - 0.16, 0.44, 0.32, z + 0.5), flat('paper top-sheet', x - 0.16, y - 0.2, 0.44, 0.32, z + 2))
  if (kind === 'books') g.append(solid('book-a', x - 0.25, y - 0.18, 0.5, 0.36, z, z + 4), solid('book-b', x - 0.22, y - 0.16, 0.46, 0.34, z + 4, z + 7))
  if (kind === 'phone') g.append(flat('phone', x - 0.12, y - 0.2, 0.24, 0.42, z + 1), flat('phone-screen', x - 0.09, y - 0.16, 0.18, 0.34, z + 1.200))
  if (kind === 'swatches') ['#e0668f', '#f0b429', '#3aa0b0'].forEach((fill, i) => { const card = flat('', x - 0.28 + i * 0.17, y - 0.18, 0.15, 0.36, z + 0.5 + i * 0.3); card.setAttribute('fill', fill); g.append(card) })
  if (kind === 'mug') g.append(path(`M${px - 3.500} ${py - 7}v6q3.500 2.500 7 0v-6z`, 'mug'), el('ellipse', { cx: px, cy: py - 7, rx: 3.500, ry: 1.600, class: 'coffee' }), path(`M${px + 3.500} ${py - 5.500}q3.500 0 0 3.500`, 'mug-handle'))
  if (kind === 'bulb') g.append(el('circle', { cx: px, cy: py - 8, r: 4.500, class: 'bulb' }), path(`M${px - 2} ${py - 4}h4v3.500h-4z`, 'bulb-base'))
  return g
}

/** Một bàn có người ngồi. Trạng thái nằm ở class của nhóm, nên đổi trạng thái không phải vẽ lại. */
export function desk(look) {
  const { x, y } = look
  const [fx, fy] = at(x, y - 0.72)
  const person = el('g', { class: 'sitter', transform: `translate(${fx} ${fy + 3})` }, path('M-9-13v-12q9-6 18 0v12z', 'chair'), figure(look))
  const [lx, ly] = at(x - 0.78, y - 0.12, 18)
  const [mx, my] = at(x + 0.28, y + 0.12, 18)
  const [cx, cy] = at(x, y, 18)
  const [hx, hy] = at(x, y - 0.72, 58)
  return el('g', { class: 'desk' },
    shadow(x + 0.1, y + 0.15, 42, 20),
    person,
    solid('body', x - 0.92, y - 0.36, 1.84, 0.72, 0, 15),
    solid('top', x - 1.05, y - 0.48, 2.1, 0.96, 15, 18),
    el('ellipse', { class: 'pool', cx, cy, rx: 42, ry: 22 }),
    prop(look.prop, x + 0.84, y - 0.05),
    path(`M${mx - 9.500} ${my - 11}l17 8.500v11l-17-8.500z`, 'laptop'),
    path(`M${mx - 9.500} ${my - 11}l17 8.500`, 'edge'),
    el('ellipse', { class: 'logo', cx: mx - 1, cy: my - 1.500, rx: 1.600, ry: 1.900 }),
    path(`M${lx + 5} ${ly - 13}h13l11 17h-34z`, 'beam'),
    path(`M${lx} ${ly}v-17l10-5`, 'lamp'),
    el('ellipse', { class: 'lamp-foot', cx: lx, cy: ly, rx: 4, ry: 2 }),
    path(`M${lx + 7.500} ${ly - 22.500}h7.500l4 9.500h-15.500z`, 'shade'),
    el('g', { class: 'alert', transform: `translate(${hx + 15} ${hy})` }, path('M-8-9q0-5 5-5h7q5 0 5 5v6q0 5-5 5h-5l-6 5 1-6q-2-1-2-4z'), path('M.5-11v5.500M.5-2.500v.1', 'mark')))
}
/** Bảng tên gắn ở mặt trước bàn, để không che người ngồi hàng dưới. */
export const plateAt = ({ x, y }) => at(x - 0.1, y + 0.48, 9)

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
