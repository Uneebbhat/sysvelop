// Words that reach a lead's inbox or browser. The first three were approved by the owner,
// 14 December 2026.

export const emailCopy = {
  footer: "You are receiving this email from Sysvelop. Unsubscribe:",
  unsubscribeAsk: (email: string) => `Stop emails from Sysvelop to ${email}?`,
  unsubscribeButton: "Unsubscribe",
  unsubscribed: (email: string) => `You have been unsubscribed. Sysvelop will not email ${email} again.`,
  // TODO(owner): approve. Shown for a test email's link and for links older than 12 months.
  unsubscribeUnknown: "This unsubscribe link is not active. To stop emails, reply to the message you received.",
};
