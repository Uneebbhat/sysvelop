import type { CampaignStatus, RecipientStatus } from "./store";

export const CAMPAIGN_LABELS: Record<CampaignStatus, string> = { SENDING: "Sending", PAUSED: "Paused", CANCELLED: "Cancelled", COMPLETED: "Completed" };
export const RECIPIENT_LABELS: Record<RecipientStatus, string> = { PENDING: "Pending", SENDING: "Sending", SENT: "Sent", FAILED: "Failed", SKIPPED: "Skipped" };

export const dateTime = (d: Date, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone }).format(d);
