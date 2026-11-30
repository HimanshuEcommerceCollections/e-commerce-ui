"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { DayloraIcon } from "../DayloraIcons";
import ticketsService from "@/services/account/tickets.service";
import { getApiErrorMessage } from "@/lib/apiError";
import { CONTACT_TOPICS } from "../help/HelpCenter";
import type { MyTicket, MyTicketRow, MyTicketStatus } from "@/types/api/myTickets.types";
import { fmtLong, fmtShort, fmtTime } from "./customerShared";
import { EmptyBox, ViewHead, useAccountShell } from "./accountShell";

type Mode = { kind: "list" } | { kind: "new" } | { kind: "thread"; reference: string };

const PILL: Record<MyTicketStatus, string> = { open: "info", pending: "warn", solved: "ok" };

function Pill({ status, label }: { status: MyTicketStatus; label: string }) {
  return <span className={`pill ${PILL[status]}`}>{label}</span>;
}

function Problem({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="alert err" role="alert">
      <DayloraIcon name="alert" />
      <span>
        {error}{" "}
        <button type="button" className="link inline" onClick={retry}>
          Try again
        </button>
      </span>
    </div>
  );
}

/** Your account › Help & tickets: what you've asked us, our answers, and a way to write back. */
export function TicketsView() {
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const { refreshTickets } = useAccountShell();
  const back = useCallback(() => {
    setMode({ kind: "list" });
    refreshTickets();
    window.scrollTo(0, 0);
  }, [refreshTickets]);

  if (mode.kind === "new") return <NewTicket onCancel={back} onCreated={(reference) => setMode({ kind: "thread", reference })} />;
  if (mode.kind === "thread") return <Thread reference={mode.reference} onBack={back} />;
  return <TicketList onNew={() => setMode({ kind: "new" })} onOpen={(reference) => setMode({ kind: "thread", reference })} />;
}

function TicketList({ onNew, onOpen }: { onNew: () => void; onOpen: (reference: string) => void }) {
  const [rows, setRows] = useState<MyTicketRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    ticketsService
      .list()
      .then((r) => live && setRows(r.data.data ?? []))
      .catch((e) => live && setError(getApiErrorMessage(e, "We couldn't load your tickets.")));
    return () => {
      live = false;
    };
  }, [tick]);

  return (
    <>
      <ViewHead
        title="Help & tickets"
        sub="Questions you've sent us, and our replies."
        right={
          <button type="button" className="btn btn-primary" onClick={onNew}>
            New request
          </button>
        }
      />
      {error ? (
        <Problem error={error} retry={() => setTick((n) => n + 1)} />
      ) : !rows ? (
        <div className="skel" style={{ height: 240 }} aria-hidden="true" />
      ) : rows.length === 0 ? (
        <EmptyBox icon="headset" title="No requests yet" text="Questions about an order, a return or your account? Send us a message and we usually reply within one business day.">
          <button type="button" className="btn btn-primary" onClick={onNew}>
            Contact us
          </button>
        </EmptyBox>
      ) : (
        <ul className="tk-list" aria-label="Your tickets">
          {rows.map((t) => (
            <li key={t.reference}>
              <button type="button" className={`card tk-row${t.status === "pending" ? " wait" : ""}`} onClick={() => onOpen(t.reference)}>
                <span className="tk-top">
                  <b>{t.subject}</b>
                  <Pill status={t.status} label={t.statusLabel} />
                </span>
                <span className="tk-meta">
                  <span className="mono">{t.reference}</span> · {t.messageCount} message{t.messageCount === 1 ? "" : "s"} · updated {fmtShort(t.lastMessageAt)}
                </span>
                {t.preview ? (
                  <span className="tk-prev">
                    {t.lastFrom === "support" ? "Support: " : "You: "}
                    {t.preview}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function NewTicket({ onCancel, onCreated }: { onCancel: () => void; onCreated: (reference: string) => void }) {
  const { refreshTickets } = useAccountShell();
  const [topic, setTopic] = useState(CONTACT_TOPICS[0]);
  const [order, setOrder] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (message.trim().length < 10) {
      setFieldErr({ message: "Tell us a little more (at least 10 characters)." });
      return;
    }
    setFieldErr({});
    setBusy(true);
    try {
      const r = await ticketsService.create({ topic, orderNumber: order.trim().toUpperCase() || undefined, message: message.trim() });
      refreshTickets();
      onCreated(r.data.data!.reference);
    } catch (err) {
      const data = (err as { response?: { data?: { data?: Record<string, string> } } })?.response?.data?.data;
      if (data && typeof data === "object" && Object.keys(data).length) setFieldErr(data);
      else setError(getApiErrorMessage(err, "We couldn't send your message. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ViewHead title="New request" sub="We usually reply within 1 business day. For order questions, add your order number." />
      <form className="card tk-form" noValidate onSubmit={submit} aria-label="New request">
        {error ? (
          <div className="alert err" role="alert">
            <DayloraIcon name="alert" />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="tkTopic">Topic</label>
          <select id="tkTopic" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {CONTACT_TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tkOrder">
            Order number <span className="opt">(optional)</span>
          </label>
          <input id="tkOrder" value={order} maxLength={40} placeholder="EC-1234567" onChange={(e) => setOrder(e.target.value)} />
          {fieldErr.orderNumber ? <p className="tk-err">{fieldErr.orderNumber}</p> : null}
        </div>
        <div className="field">
          <label htmlFor="tkMsg">How can we help?</label>
          <textarea id="tkMsg" rows={6} maxLength={1500} value={message} onChange={(e) => setMessage(e.target.value)} aria-invalid={!!fieldErr.message} />
          <p className="hint">{message.length} / 1500</p>
          {fieldErr.message ? <p className="tk-err">{fieldErr.message}</p> : null}
        </div>
        <div className="tk-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Sending…" : "Send request"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </>
  );
}

function Thread({ reference, onBack }: { reference: string; onBack: () => void }) {
  const [t, setT] = useState<MyTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const { refreshTickets } = useAccountShell();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    setError(null);
    ticketsService
      .get(reference)
      .then((r) => live && setT(r.data.data ?? null))
      .catch((e) => live && setError(getApiErrorMessage(e, "We couldn't load this request.")));
    return () => {
      live = false;
    };
  }, [reference, tick]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (text.trim().length < 2) return;
    setBusy(true);
    setSendError(null);
    try {
      const r = await ticketsService.reply(reference, text.trim());
      setT(r.data.data ?? null);
      setText("");
      refreshTickets();
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "nearest" }));
    } catch (err) {
      setSendError(getApiErrorMessage(err, "We couldn't send your reply. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="link tk-back" onClick={onBack}>
        ← All requests
      </button>
      {error ? (
        <Problem error={error} retry={() => setTick((n) => n + 1)} />
      ) : !t ? (
        <div className="skel" style={{ height: 240 }} aria-hidden="true" />
      ) : (
        <>
          <ViewHead
            title={t.subject}
            sub={
              <>
                <span className="mono">{t.reference}</span> · opened {fmtLong(t.createdAt)}
              </>
            }
            right={<Pill status={t.status} label={t.statusLabel} />}
          />
          {t.status === "pending" ? (
            <div className="alert ok" role="status">
              <DayloraIcon name="clock" />
              <span>We&apos;ve replied and are waiting to hear back from you.</span>
            </div>
          ) : null}
          <ol className="tk-thread" aria-label="Messages">
            {t.messages.map((m) => (
              <li key={m.id} className={`tk-msg ${m.from}`}>
                <div className="tk-bub">
                  <p className="tk-who">
                    <b>{m.author}</b>
                    <small>
                      {fmtShort(m.createdAt)}, {fmtTime(m.createdAt)}
                    </small>
                  </p>
                  <p className="tk-body">{m.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div ref={endRef} />
          <form className="card tk-form" onSubmit={send} aria-label="Reply">
            {t.status === "solved" ? <p className="note-sm">This request is marked solved. Replying will reopen it.</p> : null}
            {sendError ? (
              <div className="alert err" role="alert">
                <DayloraIcon name="alert" />
                <span>{sendError}</span>
              </div>
            ) : null}
            <div className="field">
              <label htmlFor="tkReply">Your reply</label>
              <textarea id="tkReply" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
            </div>
            <div className="tk-actions">
              <button type="submit" className="btn btn-primary" disabled={busy || text.trim().length < 2}>
                {busy ? "Sending…" : "Send reply"}
              </button>
            </div>
          </form>
        </>
      )}
    </>
  );
}
