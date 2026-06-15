import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { PracticeRecord, WeakPoint, TimeLimit } from '@/data/types'
import { questions } from '@/data/questions'
import { calculateStats, calculateTodayPracticeCount, invalidateStatsCache } from '@/lib/stats'

interface AppState {
  practiceRecords: PracticeRecord[]
  weakPoints: WeakPoint[]

  addPracticeRecord: (record: PracticeRecord) => void
  addWeakPoint: (questionId: string) => void
  markMastered: (questionId: string) => void
  clearRecords: () => void
  getWeakPointsList: () => WeakPoint[]
  getStats: () => {
    totalPractices: number
    categoryStats: Record<string, { count: number; stuckRate: number }>
    streakDays: number
  }
  getTodayPracticeCount: () => number
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      practiceRecords: [],
      weakPoints: [],

      addPracticeRecord: (record) =>
        set((state) => {
          invalidateStatsCache()
          return {
            practiceRecords: [record, ...state.practiceRecords],
          }
        }),

      addWeakPoint: (questionId) =>
        set((state) => {
          const existing = state.weakPoints.find((wp) => wp.questionId === questionId)
          if (existing) {
            return {
              weakPoints: state.weakPoints.map((wp) =>
                wp.questionId === questionId
                  ? { ...wp, stuckCount: wp.stuckCount + 1, lastPracticeAt: new Date().toISOString(), isMastered: false }
                  : wp
              ),
            }
          }
          return {
            weakPoints: [
              { questionId, stuckCount: 1, lastPracticeAt: new Date().toISOString(), isMastered: false },
              ...state.weakPoints,
            ],
          }
        }),

      markMastered: (questionId) =>
        set((state) => ({
          weakPoints: state.weakPoints.map((wp) =>
            wp.questionId === questionId ? { ...wp, isMastered: true } : wp
          ),
        })),

      clearRecords: () => {
        invalidateStatsCache()
        set({ practiceRecords: [], weakPoints: [] })
      },

      getWeakPointsList: () => {
        const state = get()
        return state.weakPoints
          .filter((wp) => !wp.isMastered)
          .sort((a, b) => b.stuckCount - a.stuckCount)
      },

      getStats: () => {
        const state = get()
        return calculateStats(state.practiceRecords)
      },

      getTodayPracticeCount: () => {
        const state = get()
        return calculateTodayPracticeCount(state.practiceRecords)
      },
    }),
    {
      name: 'interview-bomb-storage',
    }
  )
)

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2)
}

export function getRandomQuestion(category?: string) {
  const pool = category ? questions.filter((q) => q.category === category) : questions
  return pool[Math.floor(Math.random() * pool.length)]
}

export function createPracticeRecord(
  questionId: string,
  answer: string,
  timeLimit: TimeLimit,
  actualTime: number,
  stuckCount: number
): PracticeRecord {
  return {
    id: generateId(),
    questionId,
    answer,
    timeLimit,
    actualTime,
    isTimeout: actualTime >= timeLimit,
    stuckCount,
    completedAt: new Date().toISOString(),
  }
}
