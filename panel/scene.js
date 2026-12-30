// Vẽ phòng làm việc nhìn nghiêng. Sàn tính bằng ô (x sang phải, y về phía người xem), z là chiều cao tính bằng px.
const NS = 'http://www.w3.org/2000/svg'
const CELL = 21
const WIDE = 10.4
const DEEP = 8
const WALL = 62
const LEFT = DEEP * CELL + 8
const TOP = WALL + 6
export const VIEW = { width: (WIDE + DEEP) * CELL + 16, height: TOP + ((WIDE + DEEP) * CELL) / 2 + 16 }

/** Các hàng so le để tên hàng trên không đè lên mặt người hàng dưới.
 *  Chỗ ngồi theo phòng ban: quản lý trong góc, phân tích và thiết kế sát tường, dev ở giữa, test và tài liệu gần cửa. */
const SEATS = {
  manager: { x: 1.9, y: 1.6, shirt: '#4263a8', hair: '#2b2a33', extra: 'tie' },
  ba: { x: 5, y: 1.6, shirt: '#8557b0', hair: '#5b3a29', extra: 'glasses' },
  designer: { x: 8.1, y: 1.6, shirt: '#d95b8f', hair: '#26222b', extra: 'beret' },
  ideas: { x: 2.5, y: 4.4, shirt: '#e2b32c', hair: '#8a4b2a', extra: 'bulb' },
  devlead: { x: 5.6, y: 4.4, shirt: '#1f7f92', hair: '#1f1d24', extra: 'headset' },
  developer: { x: 8.7, y: 4.4, shirt: '#2f9a68', hair: '#6d4a2f', extra: 'hood' },
  docs: { x: 3, y: 7.1, shirt: '#76808e', hair: '#c9b28a', extra: 'glasses' },
  qa: { x: 6.1, y: 7.1, shirt: '#c9782d', hair: '#322b36', extra: 'cap' }
}
const SPARE = [{ x: 9.2, y: 7.1 }]
const SPARE_LOOK = { shirt: '#5f7f8f', hair: '#3a3238', extra: '' }

export function seatsFor(names) {
  // Bot ngoài 8 vai quen thuộc ngồi vào bàn nào còn trống.
  const taken = new Set(names.map((name) => name.toLowerCase()))
  const spare = [...SPARE, ...Object.entries(SEATS).filter(([role]) => !taken.has(role)).map(([, { x, y }]) => ({ x, y }))]
  const seats = new Map()
  const standing = []
  for (const name of names) {
    const known = SEATS[name.toLowerCase()]
    const place = known ?? (spare.length ? { ...SPARE_LOOK, ...spare.shift() } : null)
    if (place) seats.set(name, place)
    else standing.push(name)
  }
  return { seats, standing }
}

export function el(name, attrs = {}, ...children) {
  const node = document.createElementNS(NS, name)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.append(...children)
  return node
}
export const at = (x, y, z = 0) => [LEFT + (x - y) * CELL, TOP + ((x + y) * CELL) / 2 - z]
const face = (cls, ...corners) => el('polygon', { class: cls, points: corners.map((c) => at(...c).map((n) => n.toFixed(1)).join(',')).join(' ') })

function box(cls, x, y, w, d, z0, z1) {
  const [x1, y1] = [x + w, y + d]
  return el('g', { class: cls },
    face('side-l', [x, y1, z0], [x1, y1, z0], [x1, y1, z1], [x, y1, z1]),
    face('side-r', [x1, y, z0], [x1, y1, z0], [x1, y1, z1], [x1, y, z1]),
    face('top', [x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]))
}

export function shell(name) {
  const g = el('g', { class: 'shell' })
  const glow = el('radialGradient', { id: 'glow' }, el('stop', { offset: '0', class: 'glow-in' }), el('stop', { offset: '.55', class: 'glow-mid' }), el('stop', { offset: '1', class: 'glow-out' }))
  const amber = el('radialGradient', { id: 'amber' }, el('stop', { offset: '0', class: 'amber-in' }), el('stop', { offset: '1', class: 'glow-out' }))
  g.append(el('defs', {}, glow, amber))
  g.append(
    face('wall-l', [0, 0, 0], [0, DEEP, 0], [0, DEEP, WALL], [0, 0, WALL]),
    face('wall-r', [0, 0, 0], [WIDE, 0, 0], [WIDE, 0, WALL], [0, 0, WALL]),
    face('slab', [0, DEEP, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -7], [0, DEEP, -7]),
    face('slab slab-r', [WIDE, 0, 0], [WIDE, DEEP, 0], [WIDE, DEEP, -7], [WIDE, 0, -7]),
    face('floor', [0, 0], [WIDE, 0], [WIDE, DEEP], [0, DEEP]),
    face('rug', [4.2, 3.05], [10, 3.05], [10, 5.75], [4.2, 5.75])
  )
  for (const y of [1.1, 3.4, 5.7]) {
    g.append(face('window', [0, y, 22], [0, y + 1.6, 22], [0, y + 1.6, 50], [0, y, 50]))
    g.append(face('sash', [0, y + 0.76, 22], [0, y + 0.84, 22], [0, y + 0.84, 50], [0, y + 0.76, 50]))
  }
  const [sx, sy] = at(3.1, 0, 43)
  const sign = el('text', { class: 'sign', transform: `matrix(1 .5 0 1 ${sx} ${sy})` })
  sign.textContent = name.length > 17 ? `${name.slice(0, 16)}…` : name
  g.append(sign, box('plant-pot', 9.25, 0.35, 0.45, 0.45, 0, 9))
  const [px, py] = at(9.47, 0.57, 9)
  g.append(el('path', { class: 'leaf', d: `M${px} ${py}q-11-6-9-17q8 4 9 17q-3-14 3-22q6 9-3 22q3-11 11-13q1 10-11 13` }))
  return g
}

/** Nhân vật, chân đặt ở (0,0). */
export function figure(look, standing = false) {
  const g = el('g', { class: standing ? 'figure walking' : 'figure' })
  const { extra } = look
  if (standing) {
    g.append(el('ellipse', { class: 'shade', cx: 0, cy: 0, rx: 8, ry: 3.5 }),
      el('path', { class: 'leg leg-a', d: 'M-2.6-11V0' }), el('path', { class: 'leg leg-b', d: 'M2.6-11V0' }))
  }
  g.append(el('path', { d: 'M-7.5-9q0-13 7.5-13t7.5 13z', fill: look.shirt }))
  if (extra === 'hood') g.append(el('path', { d: 'M-6-20q6 5 12 0l1 4q-7 5-14 0z', fill: '#247a52' }))
  if (extra === 'tie') g.append(el('path', { d: 'M-3-21.500 0-18 3-21.500z', fill: '#fff' }), el('path', { d: 'M0-19l1.600 2-1.600 7-1.600-7z', fill: '#c8413b' }))
  g.append(el('path', { class: 'arm arm-l', d: 'M-6.500-16L-6-9', stroke: look.shirt }), el('path', { class: 'arm arm-r', d: 'M6.500-16L6-9', stroke: look.shirt }))
  const head = el('g', { class: 'head' },
    el('circle', { cx: 0, cy: -27.500, r: 6.200, fill: '#efc5a0' }),
    el('path', { d: 'M-6.500-27q-.5-8 6.500-8t6.500 8q-2-4-6.500-4t-6.500 4z', fill: look.hair }),
    el('circle', { class: 'eye', cx: -2.200, cy: -26.500, r: 0.900 }), el('circle', { class: 'eye', cx: 2.200, cy: -26.500, r: 0.900 }))
  if (extra === 'glasses') head.append(el('path', { class: 'wire', d: 'M-4.400-26.500a2.200 2.200 0 1 0 4.400 0a2.200 2.200 0 1 0-4.400 0M0-26.500a2.200 2.200 0 1 0 4.400 0a2.200 2.200 0 1 0-4.400 0' }))
  if (extra === 'beret') head.append(el('path', { d: 'M-7-31q1-6 8-5.500t6.500 5q-7 2-14.500.5z', fill: '#b23a48' }))
  if (extra === 'headset') head.append(el('path', { class: 'band', d: 'M-6.300-27a6.300 6.800 0 0 1 12.600 0' }), el('rect', { x: -8, y: -29, width: 3, height: 5, rx: 1.400, fill: '#e8e8ee' }), el('rect', { x: 5, y: -29, width: 3, height: 5, rx: 1.400, fill: '#e8e8ee' }))
  if (extra === 'cap') head.append(el('path', { d: 'M-6.500-29q0-6.500 6.500-6.500t6.500 6.500l4 1q-8 .8-17-1z', fill: '#2d6f8e' }))
  if (extra === 'bulb') head.append(el('path', { d: 'M-4-34q-2-5 1-6m1 5q0-5 3-6m0 6q2-4 5-3', stroke: look.hair, 'stroke-width': 1.800, fill: 'none' }))
  g.append(head)
  return g
}

/** Một bàn có người ngồi. Trạng thái nằm ở class của nhóm, nên đổi trạng thái không phải vẽ lại. */
export function desk(name, look) {
  const { x, y } = look
  const [fx, fy] = at(x, y - 0.62)
  const person = figure(look)
  person.setAttribute('transform', `translate(${fx} ${fy + 3})`)
  const [lx, ly] = at(x - 0.7, y - 0.1, 13)
  const [mx, my] = at(x + 0.3, y + 0.05, 13)
  const [cx, cy] = at(x, y, 13)
  const [hx, hy] = at(x, y - 0.62, 40)
  return el('g', { class: 'desk', tabindex: '0', role: 'button' },
    el('title'),
    el('rect', { class: 'hit', x: cx - 30, y: fy - 36, width: 60, height: 62, rx: 6 }),
    person,
    box('table', x - 0.95, y - 0.4, 1.9, 0.8, 0, 13),
    el('ellipse', { class: 'pool', cx, cy, rx: 34, ry: 18 }),
    el('path', { class: 'screen', d: `M${mx - 7} ${my - 7.500}l12 6v8.500l-12-6z` }),
    el('path', { class: 'beam', d: `M${lx + 3} ${ly - 11}h11l9 13h-26z` }),
    el('path', { class: 'lamp', d: `M${lx} ${ly}v-14l8-4` }),
    el('path', { class: 'shade-cap', d: `M${lx + 5.5} ${ly - 18}h6l3 7.5h-12z` }),
    el('g', { class: 'flag', transform: `translate(${hx + 9} ${hy + 6})` }, el('path', { class: 'pole', d: 'M0 14V-9' }), el('path', { class: 'cloth', d: 'M0-9h12l-3 4 3 4H0z' })))
}

/** Tên nằm ở lớp trên cùng để bàn phía trước không che mất. */
export function nameplate(name, { x, y }) {
  const label = el('text', { class: 'name', x: at(x, y)[0] + 9, y: at(x + 0.95, y + 0.4)[1] + 9 })
  label.textContent = name
  return label
}

/** Đường đi giữa hai bàn, men theo lối đi giữa các dãy thay vì xuyên qua bàn. */
export function route(from, to) {
  const start = [from.x, from.y - 1.05]
  const end = [to.x + 1.25, to.y - 0.7]
  const aisle = to.y > from.y ? from.y + 1.35 : start[1]
  const side = from.x + 1.4
  const path = to.y > from.y ? [start, [side, start[1]], [side, aisle], [end[0], aisle], end] : [start, [end[0], aisle], end]
  return path.map(([x, y]) => [Math.min(Math.max(x, 0.4), WIDE - 0.4), Math.min(Math.max(y, 0.5), DEEP - 0.4)])
}
