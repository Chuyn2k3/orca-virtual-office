// Phần chạy nền: khi panel mở và hỏi, đọc trạng thái bot rồi trả lời. Không hỏi thì không làm gì.
import type { OrcaWorkerApi } from 'orca/worker'
import type {} from './protocol'
import { createReader, type Reader } from './cli'
import { buildOffice, type Office } from './office'

const FRESH_MS = 2_500
/** Bot đang bận được đọc mỗi lượt. Bot rảnh và các thứ ít đổi thì đọc thưa hơn, để máy mở ít tiến trình. */
const REST_MS = 8_000
const BOTS_MS = 30_000
const TASKS_MS = 12_000
const REST_TASKS_MS = 36_000

type Kept = { at: number; value: any[] }

export function createOfficeSource(read: Reader, now = Date.now) {
  const chats = new Map<string, Kept>()
  const tasks = new Map<string, Kept>()
  const seen = new Set<string>()
  let bots: Kept | null = null
  let last: { at: number; value: Promise<Office> } | null = null

  /** Đọc lại những bot tới lượt, ba bot một lúc để không mở quá nhiều tiến trình trên máy ít RAM. */
  async function renew(store: Map<string, Kept>, names: string[], age: (name: string) => number, load: (name: string) => Promise<any[]>) {
    const start = now()
    const queue = names.filter((name) => !store.has(name) || start - store.get(name)!.at > age(name))
    await Promise.all([0, 1, 2].map(async () => {
      for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
        // Một bot vừa bị xóa hay đổi tên không được làm trống cả văn phòng; lượt sau sẽ thử lại.
        store.set(name, await load(name).then((value) => ({ at: start, value }), () => ({ at: -Infinity, value: [] })))
      }
    }))
    return Object.fromEntries(names.map((name) => [name, store.get(name)!.value]))
  }
  const busy = (name: string) => Boolean(chats.get(name)?.value.some((chat) => chat.lastTurn?.state === 'open'))

  /** Bot có tin mới gửi hoặc nhận thì trạng thái sắp đổi, nên đọc ngay. */
  function stirred(messages: any[]) {
    const fresh = messages.filter((message) => !seen.has(String(message.id)))
    seen.clear()
    for (const message of messages) seen.add(String(message.id))
    const ids = new Set(fresh.flatMap((message) => [message.from_handle, message.to_handle]).map((handle) => String(handle ?? '').replace('orca_session_id:', '')))
    return new Set([...chats].filter(([, kept]) => kept.value.some((chat) => ids.has(chat.id))).map(([name]) => name))
  }

  async function load(): Promise<Office> {
    const [messages, workers] = await Promise.all([
      read('messages').then((answer) => answer.messages, () => []),
      read('workers').then((answer) => answer.workers, () => []),
      !bots || now() - bots.at > BOTS_MS ? read('bots').then((answer) => { bots = { at: now(), value: answer.bots } }) : null
    ])
    const list = bots!.value as { name: string }[]
    const names = list.map((bot) => bot.name)
    const moved = stirred(messages)
    const talk = await renew(chats, names, (name) => (moved.has(name) || busy(name) ? 0 : REST_MS), async (name) => (await read('chats', name)).chats)
    const work = await renew(tasks, names, (name) => (moved.has(name) || busy(name) ? TASKS_MS : REST_TASKS_MS), async (name) => (await read('tasks', name)).items)
    return buildOffice({ bots: list, chats: talk, tasks: work, messages, workers })
  }

  return () => {
    if (!last || now() - last.at > FRESH_MS) {
      const value = load()
      last = { at: now(), value }
      value.catch(() => { last = null })
    }
    return last.value
  }
}

export default function activate(orca: OrcaWorkerApi): void {
  const office = createOfficeSource(createReader())
  orca.panels.handle('office.read', () => office())
}
