// Biến dữ liệu thô của Orca thành văn phòng: phòng, người, tin nhắn. Không gọi gì ra ngoài.
export type State = 'working' | 'waiting' | 'failed' | 'idle'
export type Person = { name: string; state: State; since: number | null; asked: string | null; said: string | null; paused: boolean }
export type Room = { name: string; private: boolean; people: Person[] }
export type Message = { id: string; from: string; to: string; room: string; kind: 'handoff' | 'question' | 'reply' | 'note'; subject: string }
export type Waiting = { bot: string; room: string; title: string }
export type Worker = { id: string; name: string; agent: string; stalled: boolean }
export type Office = { rooms: Room[]; messages: Message[]; waiting: Waiting[]; workers: Worker[] }

type Chat = { id: string; title: string | null; lastActivityAt: number; lastAsked: string | null; lastSaid: string | null; closed?: boolean; lastTurn?: { state: string; outcome?: string; at: number } | null }
export type Raw = {
  bots: { name: string; paused?: boolean }[]
  chats: Record<string, Chat[]>
  waiting: Record<string, any[]>
  messages: any[]
  workers: any[]
}

export const PRIVATE_ROOM = 'Chat riêng'
const isSeat = (chat: Chat) => chat.id.startsWith('bot-group-member-')
const roomOf = (chat: Chat) => (isSeat(chat) ? chat.title || 'Nhóm chưa đặt tên' : PRIVATE_ROOM)
const isOpen = (chat: Chat) => chat.lastTurn?.state === 'open'

function person(name: string, paused: boolean, chats: Chat[], waits: boolean): Person {
  // Một bot có thể có nhiều cuộc chat trong cùng phòng: ưu tiên cuộc đang chạy, rồi tới cuộc mới nhất.
  const chat = [...chats].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || b.lastActivityAt - a.lastActivityAt)[0]
  const state: State = waits ? 'waiting' : isOpen(chat) ? 'working' : chat.lastTurn?.outcome === 'failure' ? 'failed' : 'idle'
  return { name, state, paused, since: chat.lastTurn?.at ?? null, asked: chat.lastAsked, said: chat.lastSaid }
}

function kindOf(type: string, subject: string): Message['kind'] {
  if (type === 'handoff' || type === 'question') return type
  return /^re:/i.test(subject) ? 'reply' : 'note'
}

export function buildOffice(raw: Raw): Office {
  const seat = new Map<string, { bot: string; room: string }>()
  const rooms = new Map<string, Room>()
  const waiting: Waiting[] = []
  for (const bot of raw.bots) {
    for (const item of raw.waiting[bot.name] ?? []) {
      const room = item.chat?.id?.startsWith('bot-group-member-') ? item.chat.title : PRIVATE_ROOM
      waiting.push({ bot: bot.name, room: room || PRIVATE_ROOM, title: String(item.title ?? '') })
    }
    const byRoom = new Map<string, Chat[]>()
    for (const chat of raw.chats[bot.name] ?? []) {
      const room = roomOf(chat)
      seat.set(chat.id, { bot: bot.name, room })
      if (!chat.closed) byRoom.set(room, [...(byRoom.get(room) ?? []), chat])
    }
    for (const [name, chats] of byRoom) {
      const room = rooms.get(name) ?? { name, private: name === PRIVATE_ROOM, people: [] }
      const waits = waiting.some((item) => item.bot === bot.name && item.room === name)
      room.people.push(person(bot.name, Boolean(bot.paused), chats, waits))
      rooms.set(name, room)
    }
  }

  const messages: Message[] = []
  for (const row of raw.messages) {
    const from = seat.get(String(row.from ?? '').replace('orca_session_id:', ''))
    const to = seat.get(String(row.to ?? '').replace('orca_session_id:', ''))
    // Tin của worker hoặc của cuộc chat đã đóng thì không biết ai gửi: bỏ qua thay vì đoán.
    if (!from || !to || from.bot === to.bot) continue
    const subject = String(row.subject ?? '')
    messages.push({ id: String(row.id), from: from.bot, to: to.bot, room: to.room, kind: kindOf(row.type, subject), subject: subject.replace(/^(re:\s*)+/i, '') })
  }

  const list = [...rooms.values()].sort((a, b) => Number(a.private) - Number(b.private) || a.name.localeCompare(b.name, 'vi'))
  const groups = list.filter((room) => !room.private)
  // Phòng chat riêng chỉ hiện khi có việc trong đó, hoặc khi chưa có nhóm nào.
  const shown = list.filter((room) => !room.private || !groups.length || room.people.some((p) => p.state === 'working' || p.state === 'waiting'))
  const workers = raw.workers.map((row) => ({
    id: String(row.dispatchId),
    name: String(row.workspace ?? row.taskId ?? 'worker').split(/[\\/:]/).filter(Boolean).pop() ?? 'worker',
    agent: String(row.agent ?? 'worker'),
    stalled: Boolean(row.stalled)
  }))
  return { rooms: shown, messages, waiting, workers }
}
