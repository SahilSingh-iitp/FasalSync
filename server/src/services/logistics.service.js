// Logistics provider integration placeholder. The platform records terms; it does not operate transport.
export async function estimateDelivery() {
  throw Object.assign(new Error('Logistics integration is not configured'), {status:501});
}
