// Payment provider integration intentionally not implemented.
// Add Razorpay only after defining escrow/settlement, refund and webhook requirements.
// Never store card, UPI PIN or bank credentials in this application.
export async function createPaymentOrder() {
  throw Object.assign(new Error('Payment integration is not configured'), {status:501});
}
