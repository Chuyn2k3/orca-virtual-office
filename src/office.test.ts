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
  tasks: {}, messages: [], workers: [], ...over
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

test('việc của bot nằm đúng phòng, việc chờ duyệt làm đúng bot giơ tay', () => {
  const chat = { id: 'bot-group-member-b1', title: 'Dr Mayday' }
  const office = buildOffice(raw({ tasks: { BA: [{ uid: 'a', title: 'Đã xong', status: 'done', chat, lastActivityAt: 1 }, { uid: 'b', title: 'Duyệt yêu cầu', status: 'needs-you', chat, lastActivityAt: 2 }] } }))
  assert.deepEqual(office.rooms[0].tasks.map((t) => [t.title, t.status, t.bot]), [['Duyệt yêu cầu', 'needs-you', 'BA'], ['Đã xong', 'done', 'BA']])
  assert.equal(office.rooms[0].people[1].state, 'waiting')
})

test('Orca viết trạng thái bằng gạch dưới thì vẫn hiểu', () => {
  const chat = { id: 'bot-group-member-b1', title: 'Dr Mayday' }
  const item = (uid: string, status: string) => ({ uid, title: uid, status, chat, lastActivityAt: 1 })
  const office = buildOffice(raw({ tasks: { BA: [item('a', 'needs_you'), item('b', 'in_progress')] } }))
  assert.deepEqual(office.rooms[0].tasks.map((t) => t.status), ['needs-you', 'in-progress'])
  assert.equal(office.rooms[0].people.find((p) => p.name === 'BA')?.state, 'waiting')
})

test('tin nhắn gắn đúng người, đúng giờ; tin không rõ người gửi bị bỏ', () => {
  const mail = (id: string, from: string, to: string, type: string, subject: string, body = '') => ({ id, type, subject, body, created_at: '2026-12-30T10:33:21Z', from_handle: `orca_session_id:${from}`, to_handle: `orca_session_id:${to}` })
  const { messages } = buildOffice(raw({ messages: [
    mail('1', 'bot-group-member-m1', 'bot-group-member-b1', 'handoff', 'Phân tích', 'x'.repeat(5000)),
    mail('2', 'bot-group-member-b1', 'bot-group-member-m1', 'status', 'Re: Phân tích'),
    mail('3', 'la-ai-do', 'bot-group-member-m1', 'status', 'x')
  ] })).rooms[0]
  assert.deepEqual(messages.map((m) => [m.from, m.to, m.kind, m.subject]), [['Manager', 'BA', 'handoff', 'Phân tích'], ['BA', 'Manager', 'reply', 'Phân tích']])
  assert.equal(messages[0].at, Date.UTC(2026, 11, 30, 10, 33, 21))
  assert.ok(messages[0].body.length < 1700)
})

test('việc do bot khác giao hiện tên người giao và tiêu đề, không hiện mã', () => {
  const data = raw({ messages: [
    { id: '1', type: 'question', subject: 'Dr Mayday #0: Đọc tài liệu và tóm tắt', body: 'Đọc đi', created_at: '2026-12-30T10:00:00Z', from_handle: 'orca_session_id:bot-group-member-m1', to_handle: 'orca_session_id:bot-group-member-b1' },
    { id: '2', type: 'status', subject: 'Re: Dr Mayday #0', body: 'Đã đọc xong', created_at: '2026-12-30T10:05:00Z', from_handle: 'orca_session_id:bot-group-member-b1', to_handle: 'orca_session_id:bot-group-member-m1' }
  ] })
  const chat = data.chats.BA.find((c) => c.id === 'bot-group-member-b1')!
  chat.lastAsked = '──── From: ORCA_SESSION_ID:BOT-GROUP-MEMBER-M1 (orca_session_id:bot-group-member-m1) (question) ──── Subject: Re: Dr Mayday #0: Đọc tài '
  chat.lastSaid = ''
  const ba = buildOffice(data).rooms[0].people[1]
  assert.equal(ba.asked, 'Manager: Dr Mayday #0: Đọc tài liệu và tóm tắt')
  assert.equal(ba.said, 'Đã đọc xong')
})

test('câu trả lời gửi về không bị ghi thành việc được giao', () => {
  const data = raw()
  const chat = data.chats.Manager.find((c) => c.id === 'bot-group-member-m1')!
  const ask = (type: string, subject: string) => {
    chat.lastAsked = `──── From: X (orca_session_id:bot-group-member-b1) (${type}) ──── Subject: ${subject}`
    const { asked, told } = buildOffice(data).rooms[0].people[0]
    return [asked, told]
  }
  assert.deepEqual(ask('status', 'Re: Đọc tài liệu'), ['BA trả lời: Đọc tài liệu', true])
  assert.deepEqual(ask('status', 'Đọc tài liệu'), ['BA nhắn: Đọc tài liệu', true])
  assert.deepEqual(ask('handoff', 'Đọc tài liệu'), ['BA: Đọc tài liệu', false])
})

test('chỉ có lệnh xem, tên bot không chèn được cờ lệnh', () => {
  const all = (['bots', 'chats', 'tasks', 'messages', 'workers'] as const).map((name) => argsFor(name, 'BA').join(' '))
  assert.deepEqual(all, [
    'bot list --json',
    'bot chats --bot BA --json',
    'bot item list --bot BA --all --limit 30 --json',
    'orchestration inbox --limit 30 --full --json',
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
  const source = createOfficeSource(async (name) => { if (name === 'bots') calls++; throw new Error('Orca tắt') }, () => 1000)
  await assert.rejects(source()); await assert.rejects(source())
  assert.equal(calls, 2)
})

test('bot bận đọc mỗi lượt, bot rảnh đọc thưa, có tin mới thì đọc ngay', async () => {
  let clock = 0
  let asked: string[] = []
  const data = raw()
  const source = createOfficeSource(async (name, bot) => {
    asked.push(bot ? `${name} ${bot}` : name)
    if (name === 'bots') return { bots: data.bots }
    if (name === 'chats') return { chats: data.chats[bot!] }
    if (name === 'tasks') return { items: [] }
    return { messages: data.messages, workers: [] }
  }, () => clock)
  const next = async (ms: number) => { clock += ms; asked = []; await source(); return asked.filter((one) => !['messages', 'workers'].includes(one)).sort() }
  assert.deepEqual(await next(0), ['bots', 'chats BA', 'chats Manager', 'tasks BA', 'tasks Manager'])
  assert.deepEqual(await next(4000), ['chats Manager'])
  data.messages.push({ id: '1', type: 'handoff', subject: 'x', from_handle: 'orca_session_id:bot-group-member-m1', to_handle: 'orca_session_id:bot-group-member-b1' })
  assert.deepEqual(await next(4000), ['chats BA', 'chats Manager'])
  assert.deepEqual(await next(4500), ['chats Manager', 'tasks Manager'])
  assert.deepEqual(await next(4500), ['chats BA', 'chats Manager'])
  assert.deepEqual(await next(20000), ['bots', 'chats BA', 'chats Manager', 'tasks BA', 'tasks Manager'])
})
