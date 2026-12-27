import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), getSession: vi.fn() }))
vi.mock('./supabaseClient', () => ({ requireSupabaseClient: () => ({ from: mocks.from, rpc: mocks.rpc, auth: { getSession: mocks.getSession } }) }))

import {
  deleteCommunityPost,
  filterCommunityPosts,
  getAnnouncementMotionClass,
  hasCommunityAnnouncements,
  loadCommunityFeedData,
  listPublicCommunityPosts,
  reportCommunityPost,
  submitCommunityPost,
  validateCommunityPost,
  validateExternalUrl,
} from './communityService'
import type { CommunityPost } from '../types/community'

const post: CommunityPost = {
  id: 'post-1', contributor_name: 'Asha', headline: 'Easy breakfast ideas', description: 'Try oats and fruit.',
  category: 'Food', external_url: null, created_at: '2026-12-27T10:00:00.000Z',
}
const input = { contributorName: 'Asha', headline: post.headline, description: post.description, category: 'Food' as const, externalUrl: '' }

function queryChain(result: { data?: unknown; error?: { code?: string; message?: string } | null } = { data: [post], error: null }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {}
  chain.select = vi.fn(() => chain)
  chain.order = vi.fn(() => chain)
  chain.limit = vi.fn().mockResolvedValue(result)
  chain.range = vi.fn().mockResolvedValue(result)
  chain.insert = vi.fn(() => chain)
  chain.single = vi.fn().mockResolvedValue(result)
  chain.delete = vi.fn(() => chain)
  chain.eq = vi.fn().mockResolvedValue(result)
  chain.then = vi.fn((resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve))
  return chain
}

describe('public community feed services', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null })
    mocks.rpc.mockResolvedValue({ data: false, error: null })
  })

  it('reads public posts without requiring an authenticated session', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    const chain = queryChain({ data: [post], error: null })
    mocks.from.mockReturnValue(chain)
    await expect(listPublicCommunityPosts()).resolves.toEqual([post])
    expect(mocks.from).toHaveBeenCalledWith('community_posts')
    expect(chain.select).toHaveBeenCalledWith('id,contributor_name,headline,description,category,external_url,created_at')
    expect(chain.range).toHaveBeenCalledWith(0, 999)
  })

  it('loads posts for logged-out visitors without calling session or admin APIs', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    mocks.from.mockReturnValue(queryChain({ data: [post], error: null }))
    await expect(loadCommunityFeedData(false)).resolves.toEqual({ posts: [post], isAdmin: false, reports: [] })
    expect(mocks.getSession).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })

  it('paginates public posts so the feed is not truncated at the first page', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, index) => ({ ...post, id: `post-${index}` }))
    const first = queryChain({ data: firstPage, error: null })
    const second = queryChain({ data: [post], error: null })
    mocks.from.mockReturnValueOnce(first).mockReturnValueOnce(second)
    const result = await listPublicCommunityPosts()
    expect(result).toHaveLength(1001)
    expect(first.range).toHaveBeenCalledWith(0, 999)
    expect(second.range).toHaveBeenCalledWith(1000, 1999)
  })

  it('loads the same public posts for signed-in regular users and admins', async () => {
    mocks.from.mockReturnValue(queryChain({ data: [post], error: null }))
    mocks.rpc.mockResolvedValue({ data: false, error: null })
    await expect(loadCommunityFeedData(true)).resolves.toEqual({ posts: [post], isAdmin: false, reports: [] })

    mocks.rpc.mockResolvedValue({ data: true, error: null })
    mocks.from.mockReturnValueOnce(queryChain({ data: [post], error: null })).mockReturnValueOnce(queryChain({ data: [], error: null }))
    await expect(loadCommunityFeedData(true)).resolves.toEqual({ posts: [post], isAdmin: true, reports: [] })
  })

  it('requires login before submitting and associates the post with the current user', async () => {
    mocks.getSession.mockResolvedValueOnce({ data: { session: null }, error: null })
    await expect(submitCommunityPost(input)).rejects.toThrow(/Sign in/)
    expect(mocks.from).not.toHaveBeenCalled()

    const chain = queryChain({ data: post, error: null })
    mocks.from.mockReturnValue(chain)
    await submitCommunityPost(input)
    expect(chain.insert).toHaveBeenCalledWith(expect.objectContaining({ contributor_name: 'Asha' }))
    expect(chain.insert.mock.calls[0][0]).not.toHaveProperty('user_id')
  })

  it('requires login before reporting', async () => {
    mocks.getSession.mockResolvedValueOnce({ data: { session: null }, error: null })
    await expect(reportCommunityPost('post-1')).rejects.toThrow(/Sign in/)
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('prevents unauthorized deletion before a request is made', async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null })
    await expect(deleteCommunityPost('post-1')).rejects.toThrow(/administrator/)
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('allows the service to request deletion only after the admin check succeeds', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null })
    const chain = queryChain({ data: null, error: null })
    mocks.from.mockReturnValue(chain)
    await deleteCommunityPost('post-1')
    expect(mocks.from).toHaveBeenCalledWith('community_posts')
    expect(chain.delete).toHaveBeenCalledOnce()
    expect(chain.eq).toHaveBeenCalledWith('id', 'post-1')
  })

  it('submits reports and maps the unique constraint to duplicate-report feedback', async () => {
    const chain = queryChain({ data: null, error: null })
    mocks.from.mockReturnValue(chain)
    await reportCommunityPost('post-1')
    expect(mocks.from).toHaveBeenCalledWith('community_reports')
    expect(chain.insert).toHaveBeenCalledWith({ post_id: 'post-1', reason: 'Inappropriate content' })
    expect(chain.insert.mock.calls[0][0]).not.toHaveProperty('reporter_user_id')

    mocks.from.mockReturnValue(queryChain({ data: null, error: { code: '23505', message: 'unique constraint' } }))
    await expect(reportCommunityPost('post-1')).rejects.toThrow(/already reported/)
  })

  it('validates HTTP and HTTPS links and rejects unsafe schemes', () => {
    expect(validateExternalUrl(' https://example.com/path ')).toBe('https://example.com/path')
    expect(validateExternalUrl('http://example.com')).toBe('http://example.com/')
    expect(() => validateExternalUrl('javascript:alert(1)')).toThrow(/HTTP and HTTPS/)
    expect(() => validateExternalUrl('https://user:pass@example.com')).toThrow(/HTTP and HTTPS/)
  })

  it('validates post limits, public-name privacy, and categories', () => {
    expect(validateCommunityPost(input).headline).toBe(input.headline)
    expect(() => validateCommunityPost({ ...input, headline: 'x'.repeat(101) })).toThrow(/100 characters/)
    expect(() => validateCommunityPost({ ...input, description: 'x'.repeat(501) })).toThrow(/500 characters/)
    expect(() => validateCommunityPost({ ...input, description: 'Contact me at person@example.com' })).toThrow(/email addresses/)
    expect(() => validateCommunityPost({ ...input, contributorName: 'person@example.com' })).toThrow(/Email addresses/)
    expect(() => validateCommunityPost({ ...input, category: 'Unknown' as never })).toThrow(/category/)
  })

  it('filters by headline and category and returns an empty list when nothing matches', () => {
    expect(filterCommunityPosts([post], 'BREAKFAST', 'Food')).toEqual([post])
    expect(filterCommunityPosts([post], '', 'Fitness')).toEqual([])
    expect(filterCommunityPosts([], 'rice')).toEqual([])
  })

  it('uses a static ticker class for reduced motion preferences', () => {
    expect(getAnnouncementMotionClass(true)).toBe('community-ticker-static')
    expect(getAnnouncementMotionClass(false)).toBe('community-ticker-moving')
  })

  it('hides an empty ticker and selects the reduced-motion presentation', () => {
    expect(hasCommunityAnnouncements([])).toBe(false)
    expect(hasCommunityAnnouncements([post])).toBe(true)
    expect(getAnnouncementMotionClass(true)).toBe('community-ticker-static')
  })
})
