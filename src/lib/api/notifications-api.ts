/** Module 10 — the signed-in user's in-app notifications (every role reads only its own). */
import { apiFetch } from "./http";

export interface PortalNotification {
  id: string;
  title: string;
  body: string;
  href: string | null;
  severity: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
  readAt: string | null;
  createdAt: string;
}

export async function listNotifications(limit = 10) {
  return apiFetch<{ data: PortalNotification[]; unread: number }>(`/notifications?limit=${limit}`, { auth: true });
}

export async function markNotificationRead(id: string) {
  await apiFetch(`/notifications/${id}/read`, { method: "POST", auth: true });
}

export async function markAllNotificationsRead() {
  await apiFetch("/notifications/read-all", { method: "POST", auth: true });
}
