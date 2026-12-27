export const communityCategories = ['Fitness', 'Gym', 'Food', 'Nutrition', 'Workout', 'General'] as const
export type CommunityCategory = (typeof communityCategories)[number]

export interface CommunityPost {
  id: string
  contributor_name: string
  headline: string
  description: string
  category: CommunityCategory
  external_url: string | null
  created_at: string
}

export interface CommunityReport {
  id: string
  post_id: string
  reporter_user_id: string
  reason: string
  created_at: string
  post?: CommunityPost | CommunityPost[] | null
}

export interface CommunityPostInput {
  contributorName: string
  headline: string
  description: string
  category: CommunityCategory
  externalUrl: string
}
