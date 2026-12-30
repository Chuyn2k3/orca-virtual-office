import { assert, test } from 'orca/testing'
import { argsFor, findOrca } from './cli'
import { buildOffice, PRIVATE_ROOM, type Raw } from './office'
import { createOfficeSource } from './worker'

const seat = (id: string, title: string, turn: object | null, at = 1) => ({ id: `bot-group-member-${id}`, title, lastActivityAt: at, lastAsked: 'hỏi', lastSaid: 'đáp', lastTurn: turn as any })
const home = (id: string, turn: object | null = null) => ({ id, title: 'Home', lastActivityAt: 1, lastAsked: null, lastSaid: null, lastTurn: turn as any })
const raw = (over: Partial<Raw> = {}): Raw => ({
  bots: [{ name: 'Manager' }, { name: 'BA' }],
  chats: {
    Manager: [seat('m1', 'Dr Mayday', { state: 'open', at: 5 }), home('mh')],
    BA: [seat('b1', 'Dr Mayday', { state: 'settled', outcome: 'success', at: 3 }), home('bh')]
  },
  waiting: {}, messages: [], workers: [], ...over
})

test('mỗi nhóm chat là một phòng, bot đang chạy lượt thì đang làm', () => {
  const { rooms } = buildOffice(raw())
  assert.deepEqual(rooms.map((r) => r.name), ['Dr Mayday'])
  assert.deepEqual(rooms[0].people.map((p) => [p.name, p.state]), [['Manager', 'working'], ['BA', 'idle']])
})

test('trạng thái phòng này không lẫn sang phòng kia', () => {
  const data = raw()
  data.chats.Manager.push(seat('m2', 'Fun Edu', { state: 'settled', at: 9 }))
  const { rooms } = buildOffice(data)
  assert.deepEqual(rooms.map((r) => [r.name, r.people[0].state]), [['Dr Mayday', 'working'], ['Fun Edu', 'idle']])
})

test('chat riêng chỉ hiện khi có việc, hoặc khi chưa có nhóm', () => {
  const busy = raw()
  busy.chats.BA[1] = home('bh', { state: 'open', at: 4 })
  assert.deepEqual(buildOffice(busy).rooms.map((r) => r.name), ['Dr Mayday', PRIVATE_ROOM])
  assert.deepEqual(buildOffice(raw({ chats: { Manager: [home('mh')], BA: [home('bh')] } })).rooms.map((r) => r.name), [PRIVATE_ROOM])
})

test('việc chờ duyệt làm đúng bot giơ tay ở đúng phòng', () => {
  const office = buildOffice(raw({ waiting: { BA: [{ title: 'Duyệt yêu cầu', chat: { id: 'bot-group-member-b1', title: 'Dr Mayday' } }] } }))
  assert.deepEqual(office.waiting, [{ bot: 'BA', room: 'Dr Mayday', title: 'Duyệt yêu cầu' }])
  assert.equal(office.rooms[0].people[1].state, 'waiting')
})

test('tin nhắn được gắn đúng người, tin không rõ người gửi bị bỏ', () => {
  const mail = (id: string, from: string, to: string, type: string, subject: string) => ({ id, type, subject, from: `orca_session_id:${from}`, to: `orca_session_id:${to}` })
  const { messages } = buildOffice(raw({ messages: [
    mail('1', 'bot-group-member-m1', 'bot-group-member-b1', 'handoff', 'Phân tích'),
    mail('2', 'bot-group-member-b1', 'bot-group-member-m1', 'status', 'Re: Phân tích'),
    mail('3', 'la-ai-do', 'bot-group-member-m1', 'status', 'x')
  ] }))
  assert.deepEqual(messages.map((m) => [m.from, m.to, m.kind, m.subject]), [['Manager', 'BA', 'handoff', 'Phân tích'], ['BA', 'Manager', 'reply', 'Phân tích']])
})

test('chỉ có lệnh xem, tên bot không chèn được cờ lệnh', () => {
  const all = (['bots', 'chats', 'waiting', 'messages', 'workers'] as const).map((name) => argsFor(name, 'BA').join(' '))
  assert.deepEqual(all, [
    'bot list --json',
    'bot chats --bot BA --json',
    'bot item list --bot BA --status needs-you --json',
    'orchestration inbox --limit 30 --json',
    'orchestration worker-list --terminal-state active --json'
  ])
  assert.throws(() => argsFor('chats', '--all'))
})

test('tìm thấy orca cạnh ứng dụng, không có thì dùng PATH', () => {
  assert.match(findOrca('/x/Orca/Orca.exe', (p) => String(p).includes('resources')), /resources/)
  assert.match(findOrca('/x/Orca/Orca.exe', () => false), /^orca(\.exe)?$/)
})

test('một bot đọc lỗi không làm hỏng cả văn phòng, hỏi dồn không đọc lại', async () => {
  let calls = 0
  const source = createOfficeSource(async (name, bot) => {
    if (name === 'bots') { calls++; return { bots: raw().bots } }
    if (name === 'chats') { if (bot === 'BA') throw new Error('mất'); return { chats: raw().chats.Manager } }
    throw new Error('không có')
  }, () => 1000)
  const [a, b] = await Promise.all([source(), source()])
  assert.equal(calls, 1)
  assert.equal(a, b)
  assert.deepEqual(a.rooms[0].people.map((p) => p.name), ['Manager'])
})

test('Orca không trả lời thì báo lỗi và lần sau thử lại', async () => {
  let calls = 0
  const source = createOfficeSource(async () => { calls++; throw new Error('Orca tắt') }, () => 1000)
  await assert.rejects(source()); await assert.rejects(source())
  assert.equal(calls, 2)
})
