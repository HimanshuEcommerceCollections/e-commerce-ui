import api from "@/lib/Axios";
import type { ApiResponse } from "@/types/api/common.types";
import type { MyTicket, MyTicketInput, MyTicketRow } from "@/types/api/myTickets.types";

/** Your account › Help & tickets: the signed-in shopper's own tickets (GET/POST /api/users/me/tickets). */
const ticketsService = {
  list: () => api.get<ApiResponse<MyTicketRow[]>>("/api/users/me/tickets"),
  /** How many are waiting on the shopper's answer (nav badge). */
  waiting: () => api.get<ApiResponse<{ waiting: number }>>("/api/users/me/tickets/waiting"),
  get: (reference: string) => api.get<ApiResponse<MyTicket>>(`/api/users/me/tickets/${encodeURIComponent(reference)}`),
  create: (data: MyTicketInput) => api.post<ApiResponse<MyTicket>>("/api/users/me/tickets", data),
  reply: (reference: string, body: string) =>
    api.post<ApiResponse<MyTicket>>(`/api/users/me/tickets/${encodeURIComponent(reference)}/messages`, { body }),
};

export default ticketsService;
