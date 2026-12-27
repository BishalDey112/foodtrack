export interface InstallPromptEventLike {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export async function requestPwaInstall(event: InstallPromptEventLike): Promise<boolean> {
  await event.prompt()
  return (await event.userChoice).outcome === 'accepted'
}
