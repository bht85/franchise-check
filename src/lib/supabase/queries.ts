import { unstable_cache } from 'next/cache'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import type { Question } from '@/types'

/**
 * Cache active master questions (and their options/conditions) across requests.
 * Master questions are shared across all users and rarely change.
 */
export const getCachedActiveQuestions = unstable_cache(
  async (): Promise<Question[]> => {
    const admin = createSupabaseAdminClient()
    const { data, error } = await admin
      .from('questions')
      .select('*, options:question_options(*), conditions:question_conditions!question_id(*)')
      .eq('is_active', true)
      .order('step_number')
      .order('order_in_step')
      .order('id')

    if (error) {
      console.error('[questions-cache] failed to load questions:', error)
      return []
    }
    return ((data ?? []) as Question[]).map((q) => ({
      ...q,
      options: q.options
        ? [...q.options].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
        : q.options,
    }))
  },
  ['active-questions-v2'],
  { revalidate: 300, tags: ['questions'] }
)
