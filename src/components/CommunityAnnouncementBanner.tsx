import { useEffect, useState } from 'react'
import { getAnnouncementMotionClass, hasCommunityAnnouncements, listPublicCommunityPosts, validateExternalUrl } from '../services/communityService'
import type { CommunityPost } from '../types/community'

export default function CommunityAnnouncementBanner({ onOpenFeed }: { onOpenFeed: () => void }) {
  const [posts, setPosts] = useState<CommunityPost[]>([])
  useEffect(() => {
    let active = true
    void listPublicCommunityPosts().then((items) => { if (active) setPosts(items.slice(0, 12)) }).catch(() => { if (active) setPosts([]) })
    return () => { active = false }
  }, [])
  if (!hasCommunityAnnouncements(posts)) return null

  const motionClass = getAnnouncementMotionClass(false)
  const items = (hidden = false) => posts.map((post) => {
    let href: string | null = null
    try { href = post.external_url ? validateExternalUrl(post.external_url) : null } catch { href = null }
    const content = <><strong>{post.headline}</strong><span>by {post.contributor_name}</span></>
    return href
      ? <a key={post.id} href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" tabIndex={hidden ? -1 : undefined}>{content}</a>
      : <button key={post.id} type="button" onClick={onOpenFeed} tabIndex={hidden ? -1 : undefined}>{content}</button>
  })

  return <section className="community-announcement" aria-label="Community announcements">
    <span className="community-announcement-label">Community</span>
    <div className="community-ticker-viewport"><div className={`community-ticker-track ${motionClass}`}>
      <div className="community-ticker-group">{items()}</div>
      <div className="community-ticker-group" aria-hidden="true">{items(true)}</div>
    </div></div>
  </section>
}
