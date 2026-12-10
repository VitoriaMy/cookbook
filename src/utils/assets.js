export function publicAsset(path) {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
}

// Keep persisted menu/history paths independent of where the app is deployed.
export function imageSource(source) {
  return source?.startsWith('/assets/') ? publicAsset(source) : source;
}
