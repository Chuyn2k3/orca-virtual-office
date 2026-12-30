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
  manager: { x: 2, y: 1.7, light: '#5b8cff', shirt: '#33518f', hair: '#2b2a33', extra: 'tie', prop: 'tablet' },
  ba: { x: 5.2, y: 1.7, light: '#a58bff', shirt: '#8a5bb8', hair: '#5b3426', extra: 'long glasses', prop: 'tablet' },
  designer: { x: 8.4, y: 1.7, light: '#ef86ff', shirt: '#e0668f', hair: '#2a2028', extra: 'long beret', prop: 'swatches' },
  ideas: { x: 2.5, y: 4.6, light: '#ffd24d', shirt: '#f0b429', hair: '#a4512c', extra: 'curls', prop: 'bulb' },
  devlead: { x: 5.7, y: 4.6, light: '#35d3e6', shirt: '#1c7c8c', hair: '#231f28', extra: 'headset', prop: 'mug' },
  developer: { x: 8.9, y: 4.6, light: '#4be3a0', shirt: '#2f9a68', hair: '#74492c', extra: 'hood', prop: 'mug' },
  docs: { x: 3, y: 7.4, light: '#9fc0ea', shirt: '#6d7a8c', hair: '#d8c08d', extra: 'glasses', prop: 'books' },
  qa: { x: 6.2, y: 7.4, light: '#bfe34e', shirt: '#d9762b', hair: '#322b36', extra: 'cap', prop: 'phone' }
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

const line = (cls, ...points) => path(points.map((p, i) => `${i ? 'L' : 'M'}${at(...p).map((n) => n.toFixed(1)).join(' ')}`).join(''), cls)
const stops = (...rows) => rows.map(([offset, cls]) => el('stop', { offset, class: cls }))

/** Tủ máy chủ: đèn chỉ nháy khi có bot hoặc worker đang chạy. */
function rack(x, y, w, d) {
  const g = el('g', { class: 'rack' }, shadow(x + 0.5, y + d / 2, 34), solid('case', x, y, w, d, 0, 60))
  for (let row = 0; row < 7; row++) {
    const z = 5 + row * 7.6
    g.append(face('slot', [x + w, y + 0.12, z], [x + w, y + d - 0.12, z], [x + w, y + d - 0.12, z + 5.2], [x + w, y + 0.12, z + 5.2]))
    for (let i = 0; i < 3; i++) {
      const from = y + 0.24 + i * 0.17
      g.append(face(`led led-${(row * 2 + i) % 4}`, [x + w, from, z + 1.8], [x + w, from + 0.08, z + 1.8], [x + w, from + 0.08, z + 3.6], [x + w, from, z + 3.6]))
    }
  }
  return g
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
  towers.forEach(([y, w, h], i) => {
    g.append(onLeft(i % 2 ? 'tower far' : 'tower', y, w, 12, 12 + h))
    for (let z = 17; z < 8 + h; z += 6) for (let k = 0; k * 0.2 + 0.1 < w - 0.12; k++) if ((i * 7 + z * 3 + k * 5) % 4 < 2) g.append(onLeft('lit', y + 0.1 + k * 0.2, 0.09, z, z + 2.4))
  })
  for (const y of [0.4, 2.35, 4.3, 6.25, 8.2]) g.append(line('mullion', [0, y, 12], [0, y, 82]))
  g.append(line('mullion', [0, 0.4, 82], [0, 8.2, 82]), line('mullion', [0, 0.4, 12], [0, 8.2, 12]))
  // Sàn
  g.append(face('slab-l', [0, DEEP, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -10], [0, DEEP, -10]), face('slab-r', [WIDE, 0, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -10], [WIDE, 0, -10]))
  g.append(flat('floor', 0, 0, WIDE, DEEP))
  for (let x = 1; x < WIDE; x++) g.append(line('grid', [x, 0], [x, DEEP]))
  for (let y = 1; y < DEEP; y++) g.append(line('grid', [0, y], [WIDE, y]))
  g.append(line('edge soft', [0, DEEP, -4], [WIDE, DEEP, -4], [WIDE, 0, -4]), line('edge', [0, DEEP, -4], [WIDE, DEEP, -4], [WIDE, 0, -4]))
  g.append(line('edge soft', [0, DEEP, 1], [0, 0, 1], [WIDE, 0, 1]), line('edge', [0, DEEP, 1], [0, 0, 1], [WIDE, 0, 1]))
  g.append(onRight('screen-frame', 5.5, 4.8, 20, 84), onRight('screen', 5.62, 4.56, 22.5, 81.5))
  g.append(rack(0.08, 6.6, 0.55, 1.7))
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

/** Lõi dự án: vành sáng chia đoạn theo việc, số ở giữa là việc đã xong trên tổng số. */
export function core(tasks) {
  const counted = tasks.filter((task) => task.status !== 'cancelled')
  const total = counted.length
  const done = counted.filter((task) => task.status === 'done').length
  const [x, y] = at(CORE.x, CORE.y)
  const oval = (rx, ry) => `M${-rx} 0a${rx} ${ry} 0 1 1 ${rx * 2} 0a${rx} ${ry} 0 1 1 ${-rx * 2} 0`
  const g = el('g', { class: 'core', transform: `translate(${x} ${y})` },
    el('ellipse', { class: 'core-spill', rx: 46, ry: 23 }),
    path('M-21 0v-7a21 10.5 0 0 1 42 0v7a21 10.5 0 0 1-42 0z', 'core-base'), path(oval(21, 10.5), 'core-lid', { transform: 'translate(0 -7)' }), path(oval(14, 7), 'core-eye', { transform: 'translate(0 -7)' }),
    path('M-14-7a14 7 0 0 0 28 0l10-17h-48z', 'core-cone'))
  const ring = el('g', { transform: 'translate(0 -22)' }, path(oval(24, 12), 'orbit'))
  const span = 100 / Math.max(total, 1)
  counted.forEach((task, i) => {
    const arc = path(oval(24, 12), `arc ${task.status}`, { pathLength: 100, 'stroke-dasharray': `${span - Math.min(3, span * 0.3)} 400` })
    arc.style.setProperty('--from', String(-i * span))
    // Đoạn nào vắt qua điểm đầu của vành thì cần bản sao để không bị đứt khi vành quay.
    const twin = arc.cloneNode()
    twin.style.setProperty('--from', String(100 - i * span))
    ring.append(arc, twin)
  })
  g.append(ring)
  const label = el('text', { class: 'core-count', y: -46 })
  label.textContent = total ? `${done}/${total}` : ''
  const caption = el('text', { class: 'core-caption', y: -37 })
  caption.textContent = total ? 'việc xong' : ''
  g.append(total ? label : path('M0-60l9 12-9 12-9-12zM-9-48h18M0-60v24', 'gem'), caption)
  return g
}

/** Mỗi worker đang chạy là một drone bay quanh lõi. */
export function drones(workers) {
  const [x, y] = at(CORE.x, CORE.y)
  const g = el('g')
  ;[[38, -58], [-38, -4], [40, -8], [-32, -66]].slice(0, workers.length).forEach(([dx, dy], i) => {
    const drone = el('g', { class: `drone${workers[i].stalled ? ' stalled' : ''}` },
      path('M-9-3.500h18', 'rotor-arm'), el('ellipse', { class: 'rotor', cx: -9, cy: -4.500, rx: 4.500, ry: 1.300 }), el('ellipse', { class: 'rotor', cx: 9, cy: -4.500, rx: 4.500, ry: 1.300 }),
      path('M-5.500-3q0-3 5.500-3t5.500 3v2.500q0 4-5.500 4t-5.500-4z', 'drone-body'), el('circle', { class: 'drone-eye', cx: 0, cy: -1.500, r: 1.900 }))
    drone.style.animationDelay = `${-i * 0.9}s`
    g.append(el('g', { transform: `translate(${x + dx} ${y + dy})` }, drone))
  })
  return g
}

/** Mạch sáng dưới sàn nối từng bàn về lõi. Chỉ chảy khi bot ở bàn đó đang làm. */
export function trace(seat, i) {
  const { x, y } = seat
  const gap = i * 0.085
  const points = y > 6.5
    ? [[x + 0.5, y + 0.4], [x + 0.5, 8.1 + gap * 0.4], [CORE.x - 0.6, 8.1 + gap * 0.4]]
    : [[x + 0.5, y + 0.4], [x + 0.5, y + 1.05 + gap], [9.95 + gap, y + 1.05 + gap], [9.95 + gap, CORE.y], [CORE.x + 0.6, CORE.y]]
  const g = el('g', { class: 'trace' }, line('wire-off', ...points), line('flow', ...points))
  g.lastChild.setAttribute('pathLength', 100)
  g.style.setProperty('--role', seat.light)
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
  if (kind === 'tablet') g.append(flat('phone', x - 0.24, y - 0.2, 0.48, 0.38, z + 1), flat('phone-screen', x - 0.2, y - 0.16, 0.4, 0.3, z + 1.200))
  if (kind === 'books') g.append(solid('book-a', x - 0.25, y - 0.18, 0.5, 0.36, z, z + 4), solid('book-b', x - 0.22, y - 0.16, 0.46, 0.34, z + 4, z + 7))
  if (kind === 'phone') g.append(flat('phone', x - 0.12, y - 0.2, 0.24, 0.42, z + 1), flat('phone-screen', x - 0.09, y - 0.16, 0.18, 0.34, z + 1.200))
  if (kind === 'swatches') ['#ef86ff', '#ffd24d', '#35d3e6'].forEach((fill, i) => { const card = flat('', x - 0.28 + i * 0.17, y - 0.18, 0.15, 0.36, z + 0.5 + i * 0.3); card.setAttribute('fill', fill); g.append(card) })
  if (kind === 'mug') g.append(path(`M${px - 3.500} ${py - 7}v6q3.500 2.500 7 0v-6z`, 'mug'), el('ellipse', { cx: px, cy: py - 7, rx: 3.500, ry: 1.600, class: 'coffee' }), path(`M${px + 3.500} ${py - 5.500}q3.500 0 0 3.500`, 'mug-handle'))
  if (kind === 'bulb') g.append(el('circle', { cx: px, cy: py - 8, r: 4.500, class: 'bulb' }), path(`M${px - 2} ${py - 4}h4v3.500h-4z`, 'bulb-base'))
  return g
}

/** Hình trên màn hình ảnh nổi, vẽ trong khung 26x26 theo đúng việc của từng vai. */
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

/** Một bàn có người ngồi. Trạng thái nằm ở class của nhóm, nên đổi trạng thái không phải vẽ lại. */
export function desk(look, name, i) {
  const { x, y } = look
  const [fx, fy] = at(x, y - 0.72)
  const [mx, my] = at(x + 0.28, y + 0.12, 18)
  const [cx, cy] = at(x, y)
  const [hx, hy] = at(x, y - 0.72, 58)
  const [px, py] = at(x - 0.6, y - 0.1, 18)
  const [sx, sy] = at(x - 1.12, y - 0.1, 61)
  const g = el('g', { class: 'desk' },
    shadow(x + 0.1, y + 0.15, 42, 20),
    el('ellipse', { class: 'halo', cx, cy: cy + 3, rx: 50, ry: 25 }), el('ellipse', { class: 'halo wave', cx, cy: cy + 3, rx: 50, ry: 25 }),
    el('g', { class: 'sitter', transform: `translate(${fx} ${fy + 3})` }, path('M-10-13v-16q10-7 20 0v16z', 'chair'), path('M-10-13v-16q10-7 20 0v16', 'chair-line'), figure(look)),
    solid('body', x - 0.9, y - 0.34, 1.8, 0.68, 0, 14),
    solid('top', x - 1.05, y - 0.48, 2.1, 0.96, 14.500, 18),
    line('strip', [x - 1.05, y + 0.48, 14], [x + 1.05, y + 0.48, 14], [x + 1.05, y - 0.48, 14]),
    prop(look.prop, x + 0.84, y - 0.05),
    path(`M${mx - 9.500} ${my - 11}l17 8.500v11l-17-8.500z`, 'laptop'), path(`M${mx - 9.500} ${my - 11}l17 8.500`, 'rim'),
    el('ellipse', { class: 'logo', cx: mx - 1, cy: my - 1.500, rx: 1.600, ry: 1.900 }),
    el('ellipse', { class: 'puck', cx: px, cy: py, rx: 5.500, ry: 2.800 }),
    el('g', { class: 'holo' },
      path(`M${px - 3} ${py}L${sx} ${sy + 28}l28 14L${px + 3} ${py}z`, 'holo-cone'),
      el('g', { transform: `matrix(1 .5 0 1 ${sx} ${sy})` },
        el('rect', { class: 'pane', width: 28, height: 28, rx: 2 }), path(HOLO[name.toLowerCase()] ?? HOLO.ba, 'glyph', { transform: 'translate(1 1)', pathLength: 100 }), el('rect', { class: 'scan', width: 28, height: 1.500 }))),
    el('g', { class: 'alert', transform: `translate(${hx + 15} ${hy})` }, path('M-8-9q0-5 5-5h7q5 0 5 5v6q0 5-5 5h-5l-6 5 1-6q-2-1-2-4z'), path('M.5-11v5.500M.5-2.500v.1', 'mark')))
  g.style.setProperty('--role', look.light)
  g.style.setProperty('--i', String(i))
  return g
}
/** Bảng tên gắn ở mặt trước bàn, để không che người ngồi hàng dưới. */
export const plateAt = ({ x, y }) => at(x + 0.5, y + 0.48, 8)

/** Gói dữ liệu chạy dọc sàn theo các điểm cho trước, tới nơi thì tỏa vòng sáng. */
export function pulse(points, to, color) {
  const g = el('g', { class: 'pulse' }, line('tail', ...points), line('spark', ...points), line('spark hot', ...points))
  for (const node of g.children) node.setAttribute('pathLength', 100)
  const [cx, cy] = at(to.x, to.y)
  g.append(el('ellipse', { class: 'ripple', cx, cy: cy + 3, rx: 50, ry: 25 }))
  g.style.setProperty('--role', color)
  return g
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
