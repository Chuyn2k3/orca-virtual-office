// Cửa duy nhất ra ngoài của plugin: chỉ chạy được các lệnh XEM trong READS, không qua shell.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

const READS = {
  bots: () => ['bot', 'list'],
  chats: (bot: string) => ['bot', 'chats', '--bot', bot],
  tasks: (bot: string) => ['bot', 'item', 'list', '--bot', bot, '--all', '--limit', '30'],
  messages: () => ['orchestration', 'inbox', '--limit', '30', '--full'],
  workers: () => ['orchestration', 'worker-list', '--terminal-state', 'active']
} as const

export type ReadName = keyof typeof READS
export type Reader = (name: ReadName, bot?: string) => Promise<any>

export function argsFor(name: ReadName, bot = ''): string[] {
  // Tên bắt đầu bằng "-" sẽ bị hiểu là cờ lệnh.
  if (bot.startsWith('-')) throw new Error(`Tên bot không dùng được: ${bot}`)
  return [...READS[name](bot), '--json']
}

export function findOrca(execPath = process.execPath, exists = existsSync): string {
  const exe = process.platform === 'win32' ? 'orca.exe' : 'orca'
  const home = dirname(execPath)
  const places = [
    join(home, 'resources', 'bin', exe),
    join(home, '..', 'Resources', 'bin', exe),
    join(process.env.LOCALAPPDATA ?? home, 'Programs', 'Orca', 'resources', 'bin', exe)
  ]
  return places.find((place) => exists(place)) ?? exe
}

export function createReader(orca = findOrca()): Reader {
  return (name, bot) =>
    new Promise((resolve, reject) => {
      const options = { windowsHide: true, timeout: 15_000, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' as const }
      execFile(orca, argsFor(name, bot), options, (error, stdout) => {
        try {
          const answer = JSON.parse(stdout)
          if (answer.ok) return resolve(answer.result)
          reject(new Error(answer.error?.message ?? 'Orca từ chối lệnh xem'))
        } catch {
          reject(error ?? new Error('Orca trả về dữ liệu không đọc được'))
        }
      })
    })
}
