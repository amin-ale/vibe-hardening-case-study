// Object keys in the `receipts` bucket follow the `<user-id>/<file>` convention that
// 0003_storage_policies.sql keys its policies on. The API holds the service-role key, so
// those policies do NOT apply to anything it signs: the ownership of an object key has to
// be checked here, in the same request that checks ownership of the row pointing at it.

export function isOwnedStoragePath(path, userId) {
  if (typeof path !== 'string' || !userId) return false;

  const segments = path.split('/');
  if (segments.length < 2) return false;                       // must live inside a folder
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) return false;

  return segments[0] === userId;
}

export function ownedStoragePrefix(userId) {
  return `${userId}/`;
}
