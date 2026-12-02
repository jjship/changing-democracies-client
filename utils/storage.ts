export function storageFileUrl(path: string): string {
  return `https://${process.env.NEXT_PUBLIC_STORAGE_PULL_ZONE}.b-cdn.net/${path}`;
}
