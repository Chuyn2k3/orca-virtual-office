// Biến dữ liệu thô của Orca thành văn phòng: phòng, người, việc, tin nhắn. Không gọi gì ra ngoài.
export type State = 'working' | 'waiting' | 'failed' | 'idle'
export type Person = { name: string; state: State; since: number | null; asked: string | null; /** `asked` là tin báo về, không phải việc được giao. */ told: boolean; said: string | null; paused: boolean }
export type Task = { id: string; title: string; status: string; bot: string; at: number }
export type Message = { id: string; from: string; to: string; kind: 'handoff' | 'question' | 'reply' | 'note'; subject: string; body: string; at: number | null }
export type Room = { name: string; private: boolean; people: Person[]; tasks: Task[]; messages: Message[] }
export type Worker = { id: string; name: string; agent: string; stalled: boolean }
export type Office = { rooms: Room[]; workers: Worker[] }

type Chat = { id: string; title: string | null; lastActivityAt: number; lastAsked: string | null; lastSaid: string | null; closed?: boolean; lastTurn?: { state: string; outcome?: string; at: number } | null }
export type Raw = {
  bots: { name: string; paused?: boolean }[]
  chats: Record<string, Chat[]>
  tasks: Record<string, any[]>
  messages: any[]
  workers: any[]
}

export const PRIVATE_ROOM = 'Chat riêng'
const BODY_LIMIT = 1_600
const isSeat = (id: unknown) => String(id ?? '').startsWith('bot-group-member-')
const roomName = (chat: { id?: string; title?: string | null } | null | undefined) => (isSeat(chat?.id) ? chat?.title || 'Nhóm chưa đặt tên' : PRIVATE_ROOM)
const isOpen = (chat: Chat) => chat.lastTurn?.state === 'open'

function person(name: string, paused: boolean, chats: Chat[], waits: boolean): Person {
  // Một bot có thể có nhiều cuộc chat trong cùng phòng: ưu tiên cuộc đang chạy, rồi tới cuộc mới nhất.
  const chat = [...chats].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || b.lastActivityAt - a.lastActivityAt)[0]
  const state: State = waits ? 'waiting' : isOpen(chat) ? 'working' : chat.lastTurn?.outcome === 'failure' ? 'failed' : 'idle'
  return { name, state, paused, since: chat.lastTurn?.at ?? null, asked: chat.lastAsked, told: false, said: chat.lastSaid }
}

/** Việc do bot khác giao tới kèm một dòng mã ở đầu và bị Orca cắt ở 200 ký tự. */
const ENVELOPE = /^\W*From: \S+ \(orca_session_id:([^)\s]+)\) \((\w+)\)\W*Subject:\s*/i

/** Thay phần mã bằng tên người giao và tiêu đề đầy đủ; lấy câu trả lời từ tin nhắn nếu bot trả lời ở đó. */
function readable(person: Person, room: Room, botOf: (chat: string) => string | undefined) {
  const envelope = person.asked?.match(ENVELOPE)
  if (envelope) {
    const subject = person.asked!.slice(envelope[0].length)
    const text = subject.replace(/^(re:\s*)+/i, '').trim()
    const giver = botOf(envelope[1])
    const source = room.messages.find((m) => m.to === person.name && m.subject && (text.startsWith(m.subject) || m.subject.startsWith(text)))
    const kind = kindOf(envelope[2].toLowerCase(), subject)
    person.told = kind === 'reply' || kind === 'note'
    const verb = kind === 'reply' ? ' trả lời' : kind === 'note' ? ' nhắn' : ''
    person.asked = `${giver ? `${giver}${verb}: ` : ''}${source?.subject ?? text}`
  }
  if (!person.said) person.said = room.messages.filter((m) => m.from === person.name && m.body).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.body ?? null
}

function kindOf(type: string, subject: string): Message['kind'] {
  if (type === 'handoff' || type === 'question') return type
  return /^re:/i.test(subject) ? 'reply' : 'note'
}

export function buildOffice(raw: Raw): Office {
  const seat = new Map<string, { bot: string; room: string }>()
  const rooms = new Map<string, Room>()
  const open = (name: string) => {
    const room = rooms.get(name) ?? { name, private: name === PRIVATE_ROOM, people: [], tasks: [], messages: [] }
    rooms.set(name, room)
    return room
  }

  for (const bot of raw.bots) {
    const byRoom = new Map<string, Chat[]>()
    for (const chat of raw.chats[bot.name] ?? []) {
      const name = roomName(chat)
      seat.set(chat.id, { bot: bot.name, room: name })
      if (!chat.closed) byRoom.set(name, [...(byRoom.get(name) ?? []), chat])
    }
    const waits = new Set<string>()
    for (const item of raw.tasks[bot.name] ?? []) {
      const name = roomName(item.chat)
      // Orca trả về needs_you, in_progress; phần còn lại của plugin dùng gạch ngang.
      const status = String(item.status).replaceAll('_', '-')
      if (status === 'needs-you') waits.add(name)
      open(name).tasks.push({ id: String(item.uid ?? `${bot.name}-${item.number}`), title: String(item.title ?? ''), status, bot: bot.name, at: Number(item.lastActivityAt ?? 0) })
    }
    for (const [name, chats] of byRoom) open(name).people.push(person(bot.name, Boolean(bot.paused), chats, waits.has(name)))
  }

  for (const row of raw.messages) {
    const from = seat.get(String(row.from_handle ?? '').replace('orca_session_id:', ''))
    const to = seat.get(String(row.to_handle ?? '').replace('orca_session_id:', ''))
    // Tin của worker hoặc của cuộc chat đã đóng thì không biết ai gửi: bỏ qua thay vì đoán.
    if (!from || !to || from.bot === to.bot) continue
    const subject = String(row.subject ?? '')
    const body = String(row.body ?? '').trim()
    open(to.room).messages.push({
      id: String(row.id), from: from.bot, to: to.bot, kind: kindOf(row.type, subject),
      subject: subject.replace(/^(re:\s*)+/i, ''),
      body: body.length > BODY_LIMIT ? `${body.slice(0, BODY_LIMIT)}…` : body,
      at: Date.parse(row.created_at) || null
    })
  }

  for (const room of rooms.values()) for (const one of room.people) readable(one, room, (chat) => seat.get(chat)?.bot)

  const list = [...rooms.values()].filter((room) => room.people.length)
  for (const room of list) room.tasks.sort((a, b) => b.at - a.at)
  list.sort((a, b) => Number(a.private) - Number(b.private) || a.name.localeCompare(b.name, 'vi'))
  const busy = (room: Room) => room.people.some((p) => p.state === 'working' || p.state === 'waiting')
  const workers = raw.workers.map((row) => ({
    id: String(row.dispatchId),
    name: String(row.workspace ?? row.taskId ?? 'worker').split(/[\\/:]/).filter(Boolean).pop() ?? 'worker',
    agent: String(row.agent ?? 'worker'),
    stalled: Boolean(row.stalled)
  }))
  // Phòng chat riêng chỉ hiện khi có việc trong đó, hoặc khi chưa có nhóm nào.
  return { rooms: list.filter((room) => !room.private || list.length === 1 || busy(room)), workers }
}
