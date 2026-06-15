import { PracticeRecord, Question, PracticeStats } from '@/data/types'
import { questions } from '@/data/questions'

export interface CategoryStat {
  count: number
  stuckRate: number
}

const getToday = () => new Date().toISOString().split('T')[0]

function createCache<T>() {
  let cachedValue: T | null = null
  let cachedRecordsHash: string = ''

  const getHash = (records: PracticeRecord[]) => {
    return `${records.length}-${records[0]?.id || 'empty'}`
  }

  return {
    get: (records: PracticeRecord[], calculator: () => T): T => {
      const hash = getHash(records)
      if (cachedRecordsHash === hash && cachedValue !== null) {
        return cachedValue
      }
      cachedValue = calculator()
      cachedRecordsHash = hash
      return cachedValue
    },
    invalidate: () => {
      cachedRecordsHash = ''
      cachedValue = null
    },
  }
}

const statsCache = createCache<PracticeStats>()
const todayCountCache = createCache<number>()

export function invalidateStatsCache() {
  statsCache.invalidate()
  todayCountCache.invalidate()
}

export function calculateCategoryStats(records: PracticeRecord[]): Record<string, CategoryStat> {
  const categoryStats: Record<string, { count: number; stuckCount: number }> = {}

  records.forEach((r) => {
    const q = questions.find((q) => q.id === r.questionId)
    if (q) {
      if (!categoryStats[q.category]) {
        categoryStats[q.category] = { count: 0, stuckCount: 0 }
      }
      categoryStats[q.category].count++
      if (r.stuckCount > 0) {
        categoryStats[q.category].stuckCount++
      }
    }
  })

  const formattedCategoryStats: Record<string, CategoryStat> = {}
  Object.entries(categoryStats).forEach(([cat, data]) => {
    formattedCategoryStats[cat] = {
      count: data.count,
      stuckRate: data.count > 0 ? Math.round((data.stuckCount / data.count) * 100) : 0,
    }
  })

  return formattedCategoryStats
}

export function calculateStreakDays(records: PracticeRecord[]): number {
  const uniqueDays = new Set(records.map((r) => r.completedAt.split('T')[0]))
  const sortedDays = Array.from(uniqueDays).sort().reverse()
  let streakDays = 0
  const today = getToday()
  let checkDate = new Date(today)

  for (let i = 0; i < 365; i++) {
    const dateStr = checkDate.toISOString().split('T')[0]
    if (uniqueDays.has(dateStr)) {
      streakDays++
      checkDate.setDate(checkDate.getDate() - 1)
    } else if (i === 0) {
      checkDate.setDate(checkDate.getDate() - 1)
      continue
    } else {
      break
    }
  }

  return streakDays
}

export function calculateStats(records: PracticeRecord[]): PracticeStats {
  return statsCache.get(records, () => {
    const totalPractices = records.length
    const categoryStats = calculateCategoryStats(records)
    const streakDays = calculateStreakDays(records)

    return { totalPractices, categoryStats, streakDays }
  })
}

export function calculateTodayPracticeCount(records: PracticeRecord[]): number {
  return todayCountCache.get(records, () => {
    const today = getToday()
    return records.filter((r) => r.completedAt.startsWith(today)).length
  })
}

export function getQuestionById(questionId: string): Question | undefined {
  return questions.find((q) => q.id === questionId)
}

export function getQuestionCategory(questionId: string): string | undefined {
  const q = getQuestionById(questionId)
  return q?.category
}
