import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../components/AuthGate'
import {
  deleteCommunityPost,
  filterCommunityPosts,
  loadCommunityFeedData,
  listCommunityReports,
  reportCommunityPost,
  submitCommunityPost,
  validateCommunityPost,
} from '../services/communityService'
import { communityCategories, type CommunityCategory, type CommunityPost, type CommunityReport } from '../types/community'

const categories: Array<CommunityCategory | 'All'> = ['All', ...communityCategories]

function suggestedDisplayName(user: { user_metadata?: Record<string, unknown>; email?: string } | null): string {
  const candidates = [user?.user_metadata?.display_name, user?.user_metadata?.full_name, user?.user_metadata?.name]
  const name = candidates.find((value): value is string => typeof value === 'string' && Boolean(value.trim()) && !value.includes('@'))
  return name?.trim().slice(0, 80) ?? 'FoodTrack member'
}

function dateLabel(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

export default function CommunityFeed() {
  const { user } = useAuth()
  return <CommunityFeedContent user={user} />
}

export function PublicCommunityFeed() {
  return <CommunityFeedContent user={null} />
}

function CommunityFeedContent({ user }: { user: { user_metadata?: Record<string, unknown>; email?: string } | null }) {
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [reports, setReports] = useState<CommunityReport[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CommunityCategory | 'All'>('All')
  const [showForm, setShowForm] = useState(false)
  const [headline, setHeadline] = useState('')
  const [description, setDescription] = useState('')
  const [displayName, setDisplayName] = useState(() => suggestedDisplayName(user))
  const [postCategory, setPostCategory] = useState<CommunityCategory>('General')
  const [externalUrl, setExternalUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [feedError, setFeedError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reportedIds, setReportedIds] = useState<Set<string>>(() => new Set())
  const visiblePosts = useMemo(() => filterCommunityPosts(posts, query, category), [posts, query, category])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const result = await loadCommunityFeedData(Boolean(user))
        if (active) {
          setPosts(result.posts)
          setIsAdmin(result.isAdmin)
          setReports(result.reports)
          if (result.adminError || result.reportsError) setError(result.adminError ?? result.reportsError ?? '')
        }
      } catch (cause) {
        if (active) setFeedError(cause instanceof Error ? cause.message : 'The community feed could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [user])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    setNotice('')
    try {
      const input = validateCommunityPost({ headline, description, contributorName: displayName, category: postCategory, externalUrl })
      setBusy(true)
      const post = await submitCommunityPost(input)
      setPosts((current) => [post, ...current.filter((item) => item.id !== post.id)])
      setHeadline(''); setDescription(''); setExternalUrl('')
      setShowForm(false)
      setNotice('Your information is now visible in the community feed.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The post could not be shared.')
    } finally { setBusy(false) }
  }

  async function report(post: CommunityPost) {
    if (busy || reportedIds.has(post.id)) return
    setBusy(true); setError(''); setNotice('')
    try {
      await reportCommunityPost(post.id)
      setReportedIds((current) => new Set(current).add(post.id))
      setNotice('Thanks. Your report was sent to the administrator for review.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The report could not be sent.') }
    finally { setBusy(false) }
  }

  async function remove(post: CommunityPost) {
    if (!isAdmin || busy || !window.confirm(`Delete “${post.headline}” and its reports?`)) return
    setBusy(true); setError(''); setNotice('')
    try {
      await deleteCommunityPost(post.id)
      setPosts((current) => current.filter((item) => item.id !== post.id))
      setReports((current) => current.filter((item) => item.post_id !== post.id))
      setNotice('The post was deleted.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The post could not be deleted.') }
    finally { setBusy(false) }
  }

  async function refreshReports() {
    try { setReports(await listCommunityReports()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Reports could not be loaded.') }
  }

  return <>
    <section className="page-heading community-page-heading">
      <div><p className="eyebrow">FOODTRACK COMMUNITY</p><h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.055em] text-ink sm:text-[38px]">Community Feed</h1><p className="mt-2 max-w-xl text-sm leading-6 text-muted">Share useful food and movement ideas with the FoodTrack community.</p></div>
      {user && <button type="button" className="button-primary community-share-button" onClick={() => { setShowForm((current) => !current); setError('') }}>{showForm ? 'Close form' : 'Share Information'}</button>}
    </section>

    {showForm && user && <section className="panel community-form-panel" aria-labelledby="community-form-title">
      <div className="panel-heading"><div><h2 id="community-form-title">Share information</h2><p className="mt-1 text-xs text-muted">Posts are public. Do not include private or medical information.</p></div></div>
      <form className="community-form" onSubmit={submit}>
        <label>Headline <span>({headline.length}/100)</span><input required maxLength={100} value={headline} onChange={(event) => setHeadline(event.target.value)} /></label>
        <label>Description <span>({description.length}/500)</span><textarea required maxLength={500} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
        <label>Public display name <span>(shown to everyone; no email addresses)</span><input required maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
        <label>Category<select required value={postCategory} onChange={(event) => setPostCategory(event.target.value as CommunityCategory)}>{communityCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>External link <span>(optional, HTTP or HTTPS)</span><input type="url" inputMode="url" placeholder="https://example.com" value={externalUrl} onChange={(event) => setExternalUrl(event.target.value)} /></label>
        <div className="community-form-footer"><p>Links open in a new tab. FoodTrack displays plain text and does not render HTML.</p><button type="submit" className="button-primary" disabled={busy}>{busy ? 'Sharing…' : 'Share post'}</button></div>
      </form>
    </section>}

    <section className="panel community-filter-panel" aria-label="Filter community posts">
      <label className="community-search-label">Search headlines<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the community" /></label>
      <div className="community-category-list" aria-label="Filter by category">{categories.map((item) => <button key={item} type="button" className={`community-filter ${category === item ? 'community-filter-active' : ''}`} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div>
    </section>

    {error && <p className="community-message community-message-error" role="alert">{error}</p>}
    {notice && <p className="community-message" role="status">{notice}</p>}

    {loading ? <section className="panel community-empty" aria-live="polite">Loading community posts…</section>
      : feedError ? <section className="panel community-empty" role="alert"><h2>Community posts could not be loaded</h2><p>{feedError}</p><p>Check your connection and try reloading this page.</p></section>
        : visiblePosts.length === 0 ? <section className="panel community-empty"><h2>{posts.length ? 'No matching posts' : 'The community feed is getting started'}</h2><p>{posts.length ? 'Try another headline or category.' : 'Shared food and movement ideas will appear here.'}</p></section>
        : <section className="community-post-grid" aria-label="Community posts">{visiblePosts.map((post) => <article className="panel community-post-card" key={post.id}>
          <div className="community-post-top"><span className={`community-category community-category-${post.category.toLowerCase()}`}>{post.category}</span><time dateTime={post.created_at}>{dateLabel(post.created_at)}</time></div>
          <h2>{post.headline}</h2><p className="community-post-description">{post.description}</p>
          <div className="community-post-footer"><span>Shared by <strong>{post.contributor_name}</strong></span>
            {post.external_url && <a href={post.external_url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open link <span aria-hidden="true">↗</span></a>}
          </div>
          <div className="community-post-actions">{user && <button type="button" className="community-text-action" disabled={busy || reportedIds.has(post.id)} onClick={() => void report(post)}>{reportedIds.has(post.id) ? 'Reported' : 'Report post'}</button>}{isAdmin && <button type="button" className="community-delete-action" disabled={busy} onClick={() => void remove(post)}>Delete post</button>}</div>
        </article>)}</section>}

    {isAdmin && <section className="panel community-reports-panel" aria-labelledby="community-reports-title"><div className="panel-heading"><div><h2 id="community-reports-title">Reported posts</h2><p className="mt-1 text-xs text-muted">Visible only to the configured community administrator.</p></div><button type="button" className="button-secondary" onClick={() => void refreshReports()}>Refresh reports</button></div>
      {reports.length ? <ul className="community-report-list">{reports.map((item) => {
        const post = Array.isArray(item.post) ? item.post[0] : item.post
        return <li key={item.id}><div><strong>{post?.headline ?? 'Post no longer available'}</strong><span>{item.reason} · {dateLabel(item.created_at)}</span></div>{post && <button type="button" className="community-delete-action" disabled={busy} onClick={() => void remove(post)}>Delete post</button>}</li>
      })}</ul> : <p className="community-reports-empty">No reports to review.</p>}
    </section>}
  </>
}
