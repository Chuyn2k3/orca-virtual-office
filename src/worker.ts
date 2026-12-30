// Phần chạy nền: khi panel mở và hỏi, đọc trạng thái bot rồi trả lời. Không hỏi thì không làm gì.
import type { OrcaWorkerApi } from 'orca/worker'
import type {} from './protocol'
import { createReader, type Reader } from './cli'
import { buildOffice, type Office } from './office'

const FRESH_MS = 2_500
const WAITING_MS = 15_000

/** Đọc từng nhóm nhỏ để không mở quá nhiều tiến trình cùng lúc trên máy ít RAM. */
async function eachBot<T>(names: string[], read: (name: string) => Promise<T>, fallback: T): Promise<Record<string, T>> {
  const answers: Record<string, T> = {}
  const queue = [...names]
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
        // Một bot vừa bị xóa hay đổi tên không được làm trống cả văn phòng.
        answers[name] = await read(name).catch(() => fallback)
      }
    })
  )
  return answers
}

export function createOfficeSource(read: Reader, now = Date.now) {
  let waiting: { at: number; value: Record<string, any[]> } | null = null
  let last: { at: number; value: Promise<Office> } | null = null

  async function load(): Promise<Office> {
    const bots = (await read('bots')).bots as { name: string }[]
    const names = bots.map((bot) => bot.name)
    const [chats, messages, workers] = await Promise.all([
      eachBot(names, async (name) => (await read('chats', name)).chats, []),
      read('messages').then((answer) => answer.messages, () => []),
      read('workers').then((answer) => answer.workers, () => [])
    ])
    if (!waiting || now() - waiting.at > WAITING_MS) {
      waiting = { at: now(), value: await eachBot(names, async (name) => (await read('waiting', name)).items, []) }
    }
    return buildOffice({ bots, chats, waiting: waiting.value, messages, workers })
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
