// ─── Your account › Help & tickets ───────────────────────────────────────────

export type MyTicketStatus = "open" | "pending" | "solved";

export interface MyTicketRow {
  /** T-123456 (what the confirmation email says) or TK-5312 for one the team opened. */
  reference: string;
  subject: string;
  category: string;
  status: MyTicketStatus;
  /** "We are on it" | "Waiting for you" | "Solved" */
  statusLabel: string;
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
  lastFrom: "you" | "support";
  preview: string;
}

export interface MyTicketMessage {
  id: string;
  from: "you" | "support";
  author: string;
  body: string;
  createdAt: string;
}

export interface MyTicket extends Omit<MyTicketRow, "messageCount" | "lastFrom" | "preview"> {
  solvedAt: string | null;
  messages: MyTicketMessage[];
}

export interface MyTicketInput {
  topic: string;
  orderNumber?: string;
  message: string;
}
