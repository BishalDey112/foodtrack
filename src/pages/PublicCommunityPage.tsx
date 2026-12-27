import { PublicCommunityFeed } from './CommunityFeed'

export default function PublicCommunityPage() {
  return <main className="public-community-shell">
    <header className="public-community-header"><a href="/" className="public-community-brand">FoodTrack<span>.</span></a><a className="button-secondary" href="/">Sign in</a></header>
    <div className="public-community-content"><PublicCommunityFeed /></div>
  </main>
}
