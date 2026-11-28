// Image storage adapter placeholder. Do not write uploads to a public local folder in production.
export async function getUploadUrl() {
  throw Object.assign(new Error('Cloud image storage is not configured'), {status:501});
}
