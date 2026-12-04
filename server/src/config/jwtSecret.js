const rejectedSecrets = new Set([
  'local-only-insecure-secret',
  'local-only-change-me',
  'replace-with-a-long-random-secret',
]);

export function validateProductionJwtSecret(secret) {
  if (
    typeof secret !== 'string' ||
    secret.length < 32 ||
    secret !== secret.trim() ||
    rejectedSecrets.has(secret)
  ) {
    throw new Error(
      'Production requires a unique JWT_SECRET of at least 32 characters.',
    );
  }

  return secret;
}
