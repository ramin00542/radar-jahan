import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// لاگ query فقط وقتی DB_DEBUG=1 روشن است — در dev عادی خاموش تا dev.log و server.log
// به‌مرور صدها مگابایت نشوند (ریشهٔ رشد لاگ: پرینت هر کوئری پرisma در هر درخواست)
const dbLog: ('query' | 'error' | 'warn')[] = ['error', 'warn'];
if (process.env.NODE_ENV !== 'production' && process.env.DB_DEBUG === '1') dbLog.push('query');

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: dbLog,
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
