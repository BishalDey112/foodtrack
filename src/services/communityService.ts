import { requireSupabaseClient } from './supabaseClient'
import type { CommunityCategory, CommunityPost, CommunityPostInput, CommunityReport } from '../types/community'
import { communityCategories } from '../types/community'

const containsEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i

export function validateExternalUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > 2048) throw new Error('Link must be 2048 characters or fewer.')
  let parsed: URL
  try { parsed = new URL(trimmed) } catch { throw new Error('Enter a complete HTTP or HTTPS link.') }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('Only safe HTTP and HTTPS links are allowed.')
  }
  return parsed.toString()
}

export function validateCommunityPost(input: CommunityPostInput): CommunityPostInput & { externalUrl: string } {
  const headline = input.headline.trim()
  const description = input.description.trim()
  const contributorName = input.contributorName.trim()
  if (!headline) throw new Error('Headline is required.')
  if (headline.length > 100) throw new Error('Headline must be 100 characters or fewer.')
  if (containsEmail.test(headline)) throw new Error('Do not include email addresses in a public post.')
  if (!description) throw new Error('Description is required.')
  if (description.length > 500) throw new Error('Description must be 500 characters or fewer.')
  if (containsEmail.test(description)) throw new Error('Do not include email addresses in a public post.')
  if (!contributorName || contributorName.length > 80 || contributorName.includes('@') || containsEmail.test(contributorName)) {
    throw new Error('Use a public display name of 1 to 80 characters. Email addresses are not allowed.')
  }
  if (!(communityCategories as readonly string[]).includes(input.category)) throw new Error('Choose a valid category.')
  const safeUrl = validateExternalUrl(input.externalUrl) ?? ''
  if (containsEmail.test(safeUrl)) throw new Error('Do not include email addresses in a public post link.')
  return { headline, description, contributorName, category: input.category, externalUrl: safeUrl }
}

export function filterCommunityPosts(posts: readonly CommunityPost[], query = '', category: CommunityCategory | 'All' = 'All'): CommunityPost[] {
  const needle = query.trim().toLocaleLowerCase()
  return posts.filter((post) => (category === 'All' || post.category === category)
    && (!needle || post.headline.toLocaleLowerCase().includes(needle)))
}

export function getAnnouncementMotionClass(prefersReducedMotion: boolean): string {
  return prefersReducedMotion ? 'community-ticker-static' : 'community-ticker-moving'
}

export function hasCommunityAnnouncements(posts: readonly CommunityPost[]): boolean {
  return posts.length > 0
}

async function currentUserId(): Promise<string> {
  const { data, error } = await requireSupabaseClient().auth.getSession()
  if (error) throw new Error(error.message)
  const user = data.session?.user
  if (!user) throw new Error('Sign in before using the community feed.')
  return user.id
}

export async function listPublicCommunityPosts(maxRows?: number): Promise<CommunityPost[]> {
  const client = requireSupabaseClient()
  if (maxRows !== undefined) {
    if (!Number.isInteger(maxRows) || maxRows < 1) throw new Error('Post limit must be a positive whole number.')
    const { data, error } = await client.from('community_posts')
      .select('id,contributor_name,headline,description,category,external_url,created_at')
      .order('created_at', { ascending: false }).limit(maxRows)
    if (error) throw new Error(error.message)
    return (data ?? []) as CommunityPost[]
  }
  const pageSize = 1000
  const posts: CommunityPost[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.from('community_posts')
      .select('id,contributor_name,headline,description,category,external_url,created_at')
      .order('created_at', { ascending: false }).range(offset, offset + pageSize - 1)
    if (error) throw new Error(error.message)
    const page = (data ?? []) as CommunityPost[]
    posts.push(...page)
    if (page.length < pageSize) return posts
  }
}

export interface CommunityFeedLoadResult {
  posts: CommunityPost[]
  isAdmin: boolean
  reports: CommunityReport[]
  adminError?: string
  reportsError?: string
}

export async function loadCommunityFeedData(isAuthenticated: boolean): Promise<CommunityFeedLoadResult> {
  // Post reads are public. Authentication gates only optional admin/report work.
  const posts = await listPublicCommunityPosts()
  if (!isAuthenticated) return { posts, isAdmin: false, reports: [] }

  let isAdmin = false
  try { isAdmin = await isCommunityAdmin() }
  catch (cause) { return { posts, isAdmin: false, reports: [], adminError: cause instanceof Error ? cause.message : 'Administrator status could not be checked.' } }
  if (!isAdmin) return { posts, isAdmin, reports: [] }

  try { return { posts, isAdmin, reports: await listCommunityReports() } }
  catch (cause) { return { posts, isAdmin, reports: [], reportsError: cause instanceof Error ? cause.message : 'Reports could not be loaded.' } }
}

export async function submitCommunityPost(input: CommunityPostInput): Promise<CommunityPost> {
  await currentUserId()
  const valid = validateCommunityPost(input)
  const { data, error } = await requireSupabaseClient().from('community_posts').insert({
    contributor_name: valid.contributorName,
    headline: valid.headline,
    description: valid.description,
    category: valid.category,
    external_url: valid.externalUrl || null,
  }).select('id,contributor_name,headline,description,category,external_url,created_at').single()
  if (error) throw new Error(error.message)
  return data as CommunityPost
}

export async function reportCommunityPost(postId: string, reason = 'Inappropriate content'): Promise<void> {
  await currentUserId()
  if (!postId.trim()) throw new Error('Choose a post to report.')
  const trimmedReason = reason.trim()
  if (!trimmedReason || trimmedReason.length > 300) throw new Error('Report details must be 1 to 300 characters.')
  const { error } = await requireSupabaseClient().from('community_reports').insert({ post_id: postId, reason: trimmedReason })
  if (error?.code === '23505') throw new Error('You have already reported this post.')
  if (error) throw new Error(error.message)
}

export async function isCommunityAdmin(): Promise<boolean> {
  const { data, error } = await requireSupabaseClient().rpc('is_community_admin')
  if (error) throw new Error(error.message)
  return data === true
}

export async function listCommunityReports(): Promise<CommunityReport[]> {
  await currentUserId()
  const { data, error } = await requireSupabaseClient().from('community_reports')
    .select('id,post_id,reporter_user_id,reason,created_at,post:community_posts(id,contributor_name,headline,description,category,external_url,created_at)')
    .order('created_at', { ascending: false }).limit(500)
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as CommunityReport[]
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  if (!(await isCommunityAdmin())) throw new Error('Only a FoodTrack community administrator can delete posts.')
  if (!postId.trim()) throw new Error('Choose a post to delete.')
  const { error } = await requireSupabaseClient().from('community_posts').delete().eq('id', postId)
  if (error) throw new Error(error.message)
}
