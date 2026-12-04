"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { DayloraIcon } from "../DayloraIcons";

/* =====================================================================
   Store policies, from the policy documents in /policies (last updated
   20 Nov 2026): Shipping & Delivery, Return & Refund, Cancellation,
   Privacy, and Terms & Conditions. Rendered inside the help center.
   Shipping rates and the return window come from GET /api/store/config
   so a policy never contradicts checkout.
   ===================================================================== */

export const ACCOUNT_ORDERS = "/account#orders";

const EMAIL = "connect@ecommercecollections.com";
const PRIVACY_EMAIL = "privacy@ecommercecollections.com";
const ADDRESS = "3915 Beryl Rd, Ste 130, Raleigh, NC 27607";
const SITE = "ecommercecollections.com";
const UPDATED = "November 20, 2026";
const EFFECTIVE = "November 20, 2026";

/* ---------------------------------------------------------------- store config */

export interface Policy {
  /** "$35", or null when standard shipping is never free. */
  threshold: string | null;
  options: { name: string; delivery: string; fee: string; freeOver: boolean }[];
  returnDays: number;
}

/** A policy value, or a placeholder while the store config loads. */
export function Val({ p, children }: { p: Policy | null; children: (p: Policy) => ReactNode }) {
  return p ? <>{children(p)}</> : <span className="skel-txt" aria-label="Loading" />;
}

export function ConfigError() {
  return (
    <div className="alert err" role="alert">
      <DayloraIcon name="alert" />
      <p>We couldn&apos;t load our current rates. The rates shown at checkout always apply. Please refresh to try again.</p>
    </div>
  );
}

/** The free-shipping threshold and return window as text; the policy documents' values until the config loads. */
const freeOver = (p: Policy | null) => p?.threshold ?? "$35";
const returnDays = (p: Policy | null) => p?.returnDays ?? 30;

/* ---------------------------------------------------------------- building blocks */

type Toc = readonly (readonly [id: string, title: string])[];

function Mail({ to = EMAIL }: { to?: string }) {
  return <a href={`mailto:${to}`}>{to}</a>;
}

function Head({ title, lead, callout }: { title: string; lead: string; callout: ReactNode }) {
  return (
    <header className="phead">
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      <p className="pmeta">
        <span>
          Last updated <time dateTime="2026-11-20">{UPDATED}</time>
        </span>
        <span>
          Effective <time dateTime="2026-11-20">{EFFECTIVE}</time>
        </span>
      </p>
      <div className="callout">
        <DayloraIcon name="shield" />
        <p>{callout}</p>
      </div>
    </header>
  );
}

function Contents({ toc }: { toc: Toc }) {
  return (
    <nav className="toc" aria-label="On this page">
      <h2>On this page</h2>
      <ol className="plain">
        {toc.map(([id, t]) => (
          <li key={id}>
            <a href={`#${id}`}>{t}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Sec({ toc, id, children }: { toc: Toc; id: string; children: ReactNode }) {
  const title = toc.find(([k]) => k === id)?.[1] ?? id;
  return (
    <section className="psec" id={id} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{title}</h2>
      {children}
    </section>
  );
}

function Short({ toc, children }: { toc: Toc; children: ReactNode }) {
  return (
    <Sec toc={toc} id="short">
      <ul className="short plain">{children}</ul>
    </Sec>
  );
}

function Pt({ children }: { children: ReactNode }) {
  return (
    <li>
      <DayloraIcon name="check" />
      <span>{children}</span>
    </li>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{j === 0 ? <b>{c}</b> : c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Two-column key/value table (contact details and similar). */
function Facts({ rows, label }: { rows: [string, ReactNode][]; label: string }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl facts" aria-label={label}>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <div className="note">
      <DayloraIcon name="alert" />
      <span>{children}</span>
    </div>
  );
}

/* ================================================================ Shipping & Delivery */

const SHIP_TOC = [
  ["short", "The short version"],
  ["costs", "1. What shipping costs"],
  ["where", "2. Where we ship"],
  ["time", "3. How long delivery takes"],
  ["parcels", "4. Why your order may arrive in several parcels"],
  ["tracking", "5. Tracking your order"],
  ["problems", "6. When delivery goes wrong"],
  ["signature", "7. Signature and safe place"],
  ["risk", "8. Risk and ownership"],
  ["contact", "9. Contact us"],
] as const;

function Rates({ p, failed }: { p: Policy | null; failed: boolean }) {
  if (failed) return <ConfigError />;
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th scope="col">Option</th>
            <th scope="col">Delivery</th>
            {p && !p.threshold ? (
              <th scope="col">Price</th>
            ) : (
              <>
                <th scope="col">
                  Under <Val p={p}>{(x) => x.threshold}</Val>
                </th>
                <th scope="col">
                  <Val p={p}>{(x) => x.threshold}</Val> and over
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {p
            ? p.options.map((o) => (
                <tr key={o.name}>
                  <td>
                    <b>{o.name}</b>
                  </td>
                  <td>{o.delivery}</td>
                  <td>{o.fee}</td>
                  {p.threshold && (o.freeOver ? <td className="free">Free</td> : <td>{o.fee}</td>)}
                </tr>
              ))
            : [0, 1].map((i) => (
                <tr key={i}>
                  {[0, 1, 2, 3].map((j) => (
                    <td key={j}>
                      <span className="skel-txt" aria-hidden="true" />
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

export function ShippingPolicy({ p, failed }: { p: Policy | null; failed: boolean }) {
  const t = SHIP_TOC;
  const free = freeOver(p);
  return (
    <>
      <Head
        title="Shipping & delivery policy"
        lead="What shipping costs, how long it takes, and what happens when something goes wrong."
        callout={
          <>
            Free shipping on orders over {free}. We ship to all 50 states and DC, and most orders arrive within 3–7
            business days.
          </>
        }
      />
      <Contents toc={t} />
      <Short toc={t}>
        <Pt>
          <b>Free shipping over {free}.</b> Below that, the shipping cost is shown at checkout before you pay.
        </Pt>
        <Pt>
          <b>All 50 states and Washington, DC.</b> No international shipping at the moment.
        </Pt>
        <Pt>
          <b>Most orders arrive in 3–7 business days.</b> Each product page shows its own estimate.
        </Pt>
        <Pt>
          <b>Orders can arrive in more than one parcel</b> if items come from different suppliers. You are never charged
          twice.
        </Pt>
        <Pt>
          <b>Delivery dates are estimates, not guarantees.</b> If something is badly delayed, tell us and we will fix it.
        </Pt>
      </Short>

      <Sec toc={t} id="costs">
        <Rates p={p} failed={failed} />
        <p>
          Oversized or heavy items may carry a surcharge. Where one applies, it is shown on the product page and at
          checkout.
        </p>
        <p>
          The cost is calculated on the order value before sales tax, and it is shown at checkout before you pay. There are
          no handling fees or charges added afterwards.
        </p>
        <p>
          <b>
            If part of your order is cancelled or returned and that takes the value below {free}, we do not charge you
            shipping retrospectively.
          </b>{" "}
          The order keeps the terms it had when you placed it.
        </p>
      </Sec>

      <Sec toc={t} id="where">
        <p>We deliver to all 50 US states and the District of Columbia.</p>
        <Table
          head={["Destination", "Status"]}
          rows={[
            ["All 50 states and DC", <span key="y" className="free">Yes</span>],
            ["PO boxes", "Not at the moment"],
            ["APO, FPO and DPO addresses", "Not at the moment"],
            ["US territories — Puerto Rico, Guam, US Virgin Islands", "Not at the moment"],
            ["International", "Not at the moment"],
          ]}
        />
        <p>
          Alaska and Hawaii may take longer than the standard estimate, and some oversized items cannot be sent there.
          Where that applies it is shown on the product page.
        </p>
      </Sec>

      <Sec toc={t} id="time">
        <p>
          Delivery time is made up of two parts: how long a supplier takes to pack your order, and how long the carrier
          takes to deliver it.
        </p>
        <Table
          head={["Stage", "Typical time"]}
          rows={[
            ["Processing — supplier picks and packs", "1–2 business days"],
            ["Transit — carrier delivers", "2–5 business days"],
            ["Total", <b key="t">3–7 business days</b>],
          ]}
        />
        <p>
          <b>Each product page shows its own estimate, because suppliers work to different timescales.</b> A made-to-order
          item takes longer than something sitting on a shelf.
        </p>
        <p>
          Orders placed after 2 PM ET or at weekends begin processing the next business day. Public holidays add a day.
        </p>
        <p>
          <b>Estimates are not guarantees.</b> Carriers are occasionally delayed by weather, volume or their own
          operational problems. We will always tell you what we know.
        </p>
      </Sec>

      <Sec toc={t} id="parcels">
        <p>
          We work with specialist suppliers who hold the stock and ship directly. If your order contains items from more
          than one of them, it ships as more than one parcel.
        </p>
        <ul>
          <li>
            <b>You are never charged extra for this.</b> Shipping is priced per order, not per parcel.
          </li>
          <li>
            <b>Each parcel has its own tracking,</b> and we email a link for each as it ships.
          </li>
          <li>
            <b>Parcels may arrive on different days.</b> One supplier may dispatch same-day while another takes two days.
          </li>
          <li>
            <b>Your order is not incomplete just because one parcel arrived</b> — check your dispatch emails for what is
            still on its way.
          </li>
        </ul>
        <p>
          If one parcel has arrived and another is overdue, <Link href="/help?t=contact">contact us</Link> with your order
          number and we will chase the missing one.
        </p>
      </Sec>

      <Sec toc={t} id="tracking">
        <p>
          We email a tracking link as soon as each parcel ships. If you have an account, tracking also appears under{" "}
          <Link href={ACCOUNT_ORDERS}>Your orders</Link>. You can also <Link href="/track">track an order</Link> with your
          order number.
        </p>
        <p>
          <b>Tracking can take up to 24 hours to show movement after a label is created.</b> A label is generated when the
          supplier prepares your parcel, which is sometimes before the carrier collects it.
        </p>
        <p>If tracking has not updated for 3 business days, email us and we will chase the carrier.</p>
      </Sec>

      <Sec toc={t} id="problems">
        <h3>Your parcel is late</h3>
        <p>
          If your order has not arrived 2 business days after the latest estimate, contact us. We will chase the carrier
          and, if it cannot be found, replace or refund it.
        </p>
        <h3>Tracking says delivered but you do not have it</h3>
        <p>
          Check with neighbors and anywhere the carrier may have left it safely — this resolves most cases. If it is still
          missing 24 hours later, tell us and we will open a claim with the carrier.
        </p>
        <h3>Your parcel arrived damaged</h3>
        <p>
          Tell us within 48 hours with a photograph of the item and the packaging. We will replace it or refund you in
          full, and you will not pay anything. See our <Link href="/help?t=returns">Return &amp; refund policy</Link>.
        </p>
        <h3>The address was wrong</h3>
        <p>
          If you notice an error before dispatch, contact us immediately and we will try to correct it. After dispatch we
          cannot change the address, though some carriers allow redirection.
        </p>
        <p>
          If a parcel is returned to the supplier as undeliverable because of an incorrect address, we will refund the item
          but may not be able to refund the original shipping. We will always contact you first.
        </p>
        <h3>You were not home</h3>
        <p>
          Carriers usually attempt delivery more than once or leave a card with collection instructions. Follow the
          carrier’s instructions — parcels unclaimed after their holding period are returned to the supplier.
        </p>
      </Sec>

      <Sec toc={t} id="signature">
        <p>
          Most orders are delivered without a signature. Higher-value items may require one, and this is shown at checkout
          where it applies.
        </p>
        <p>
          Delivery instructions you give the carrier — such as leaving a parcel in a safe place — are at your own risk.
          Where a carrier follows your instruction and the parcel then goes missing, we will still help you investigate,
          but we may not be able to refund it.
        </p>
      </Sec>

      <Sec toc={t} id="risk">
        <p>Risk of loss or damage passes to you when the parcel is delivered to the address you gave us.</p>
        <p>
          That said, if a parcel is lost in transit or arrives damaged, we deal with it — you do not need to claim against
          the carrier yourself.
        </p>
      </Sec>

      <Sec toc={t} id="contact">
        <Facts
          label="Shipping contact details"
          rows={[
            ["Delivery questions", <Mail key="m" />],
            ["Response time", "Within one business day"],
            ["Include", "Your order number and, if relevant, the tracking number"],
          ]}
        />
      </Sec>
    </>
  );
}

/* ================================================================ Return & Refund */

const RETURN_TOC = [
  ["short", "The short version"],
  ["what", "1. What you can return"],
  ["how", "2. How to return something"],
  ["addresses", "3. Returns go to different addresses"],
  ["faulty", "4. Faulty, damaged or incorrect items"],
  ["exchanges", "5. Exchanges"],
  ["refund", "6. Your refund"],
  ["rejected", "7. If a return is not accepted"],
  ["late", "8. Returns outside the return window"],
  ["contact", "9. Contact us"],
] as const;

export function ReturnsPolicy({ p, failed }: { p: Policy | null; failed: boolean }) {
  const t = RETURN_TOC;
  const days = `${returnDays(p)} days`;
  return (
    <>
      <Head
        title="Return & refund policy"
        lead="How to return something, what you get back, and how long it takes."
        callout={
          <>
            Free returns within {days}. You pay nothing to send something back, and we refund the shipping you originally
            paid as well.
          </>
        }
      />
      {failed && <ConfigError />}
      <Contents toc={t} />
      <Short toc={t}>
        <Pt>
          <b>{days} from delivery to change your mind,</b> on most items.
        </Pt>
        <Pt>
          <b>Returns are free.</b> We send you a prepaid label and you pay nothing.
        </Pt>
        <Pt>
          <b>Items should be unused and in their original packaging,</b> with tags attached where they came with them.
        </Pt>
        <Pt>
          <b>Faulty, damaged or wrong items are always covered,</b> whatever the date, and we pay everything.
        </Pt>
        <Pt>
          <b>Refunds reach your original payment method</b> within 5–7 business days of the item arriving back.
        </Pt>
      </Short>
      <p>
        If your order has not shipped yet, cancel it instead — that is faster. See our{" "}
        <Link href="/help?t=cancellation">Cancellation policy</Link>.
      </p>

      <Sec toc={t} id="what">
        <p>
          Most things, within {days} of delivery, as long as they are unused and in a condition we could sell again.
        </p>
        <h3>Items we cannot accept back</h3>
        <Table
          head={["Category", "Why"]}
          rows={[
            ["Perishable food and drink", "Food safety — we cannot resell it"],
            ["Personal care and cosmetics, once opened", "Hygiene. Unopened items are returnable as normal"],
            ["Underwear and swimwear, once the hygiene seal is removed", "Hygiene. Try them on over your own clothing"],
            ["Pierced jewelry", "Hygiene"],
            ["Custom, personalized and made-to-order items", "Made for you, so they cannot be resold"],
            ["Digital items and gift cards", "Not applicable where offered"],
          ]}
        />
        <p>
          Every non-returnable item is marked as such on its product page before you buy. If it was not marked, we will
          accept the return.
        </p>
        <Note>
          These exclusions never apply to faulty, damaged or incorrect items. If something is wrong with what we sent, you
          are covered regardless of category.
        </Note>
      </Sec>

      <Sec toc={t} id="how">
        <p>
          <b>Four steps, and we do most of the work.</b>
        </p>
        <ol className="steps-n four">
          <li>
            <b>Start the return</b>Go to <Link href={ACCOUNT_ORDERS}>Your orders</Link> and select the item, or use the{" "}
            <Link href="/help?t=contact">Help page</Link> if you ordered as a guest.
          </li>
          <li>
            <b>Tell us why</b>One click from a short list. It helps us fix problems, and it decides where the item goes.
          </li>
          <li>
            <b>We email a label</b>Prepaid and addressed. Print it, or use the QR code at a drop-off point.
          </li>
          <li>
            <b>Send it back</b>Repack it, attach the label, and drop it off. Keep the receipt until your refund arrives.
          </li>
        </ol>
        <p>
          <b>You have 14 days from requesting a return to send the item back.</b> After that the label expires and you will
          need to start again, which we can do if you are still within the {days}.
        </p>
        <p>
          <b>If you ordered as a guest,</b> use <Link href="/track">order lookup</Link> with your order number and the email
          address you used.
        </p>
      </Sec>

      <Sec toc={t} id="addresses">
        <p>
          Because our suppliers hold the stock and ship your order, a return goes back to the supplier who sent that item
          rather than to a single warehouse. Two practical consequences:
        </p>
        <ul>
          <li>
            <b>If your order arrived in several parcels, returns may go to several places.</b> The label we send you is
            always the right one for that item.
          </li>
          <li>
            <b>Please use the label we provide.</b> An item sent to the wrong address takes much longer to process, and we
            may not be able to trace it.
          </li>
        </ul>
        <p>
          You never pay for this and you never deal with a supplier directly. Your return, your refund and any questions all
          go through us.
        </p>
      </Sec>

      <Sec toc={t} id="faulty">
        <p>
          If something arrives broken, defective, or is simply not what you ordered, we fix it at our cost and you are not
          limited to the {days} window.
        </p>
        <p>
          <b>Tell us within 48 hours of delivery for transit damage, with a photo if you can.</b> For faults that appear
          later, contact us as soon as you notice.
        </p>
        <p>You choose what happens next:</p>
        <ul>
          <li>
            <b>A replacement</b> — we send the correct or undamaged item
          </li>
          <li>
            <b>A full refund</b> — including all shipping
          </li>
          <li>
            <b>A partial refund</b> — if you would rather keep a slightly imperfect item at a reduced price
          </li>
        </ul>
        <p>
          We will never ask you to pay return postage on a faulty or incorrect item, and in some cases we will not ask you to
          send it back at all.
        </p>
      </Sec>

      <Sec toc={t} id="exchanges">
        <p>
          The quickest route is usually to return the item for a refund and place a new order. That way you are not waiting
          on stock while your return travels back, and if the size or color you want is available you get it sooner.
        </p>
        <p>
          If you would rather exchange directly, email <Mail /> with your order number and what you would like instead. We
          will hold the replacement where we can.
        </p>
        <p>Exchanges are subject to the same {days} window and condition requirements as returns.</p>
      </Sec>

      <Sec toc={t} id="refund">
        <h3>What you get back</h3>
        <Table
          head={["Situation", "What we refund"]}
          rows={[
            ["You changed your mind", "Item price, sales tax, and the original shipping you paid"],
            ["Item was faulty, damaged or wrong", "Everything — item, tax, original shipping and any return cost"],
            ["You return part of an order", "The returned items and their tax, recalculated on what you keep"],
            ["A promotional discount applied", "The amount you actually paid, not the pre-discount price"],
          ]}
        />
        <h3>When it arrives</h3>
        <p>
          <b>
            We process your refund within 5–7 business days of the item reaching the supplier and passing a condition check.
          </b>{" "}
          You will get an email when we do.
        </p>
        <p>
          Your bank then takes its own time to show the money — usually a few days, sometimes up to a full billing cycle.
          That part is outside our control.
        </p>
        <p>Refunds go back to the original payment method. We cannot refund to a different card.</p>
        <p>
          <b>If your refund has not appeared 10 business days after our confirmation email,</b> contact us with your order
          number and we will chase it.
        </p>
      </Sec>

      <Sec toc={t} id="rejected">
        <p>
          Occasionally an item comes back in a condition we cannot accept — worn, washed, missing parts or damaged after
          delivery. If that happens we will contact you with photographs and explain. You can then:
        </p>
        <ul>
          <li>Have the item sent back to you at no charge, or</li>
          <li>Accept a partial refund reflecting the item’s condition</li>
        </ul>
        <p>We will not simply keep an item and refuse a refund without telling you.</p>
        <p>If you disagree with our assessment, reply to that email and a different person will review it.</p>
      </Sec>

      <Sec toc={t} id="late">
        <p>
          We are not obliged to accept a return after {days} for a change of mind, but we would rather keep a customer than
          win an argument. <Link href="/help?t=contact">Contact us</Link> and explain — we will often help.
        </p>
        <p>
          Faults and manufacturing defects are different, and are not limited by the {days} window. Where a manufacturer’s
          warranty applies, details are on the product page, and your rights under consumer protection law apply regardless
          of anything in this policy.
        </p>
      </Sec>

      <Sec toc={t} id="contact">
        <Facts
          label="Returns contact details"
          rows={[
            ["Returns and refunds", <Mail key="m" />],
            ["Response time", "Within one business day"],
            ["By post", ADDRESS],
          ]}
        />
        <p>
          Please do not send items to this postal address unless we have asked you to — returns go to the supplier address
          on your label.
        </p>
      </Sec>
    </>
  );
}

/* ================================================================ Cancellation */

const CANCEL_TOC = [
  ["short", "The short version"],
  ["before", "1. Cancelling before your order ships"],
  ["shipped", "2. If your order has already shipped"],
  ["suppliers", "3. Orders with items from more than one supplier"],
  ["custom", "4. Custom, personalized and made-to-order items"],
  ["we-cancel", "5. When we cancel an order"],
  ["refunds", "6. Refunds for cancelled orders"],
  ["how", "7. How to cancel"],
] as const;

export function CancellationPolicy({ p }: { p: Policy | null }) {
  const t = CANCEL_TOC;
  return (
    <>
      <Head
        title="Cancellation policy"
        lead="How to cancel an order, what happens when you do, and when we cannot stop it."
        callout={
          <>
            Before your order ships, cancelling is free and immediate. After it ships it becomes a return — still free,
            still your money back, just a few days longer.
          </>
        }
      />
      <Contents toc={t} />
      <Short toc={t}>
        <Pt>
          <b>Before your order ships, cancelling is free and immediate.</b> Tell us and we stop it.
        </Pt>
        <Pt>
          <b>After it ships, it becomes a return instead</b> — still free, still your money back, just a few days longer.
        </Pt>
        <Pt>
          <b>We refund to your original payment method</b> within 5–7 business days of cancelling.
        </Pt>
        <Pt>If we have to cancel your order, you are never charged, and we tell you why.</Pt>
        <Pt>Custom and made-to-order items have a shorter window, because production starts straight away.</Pt>
      </Short>
      <p>
        Our window is short and we would rather say so than pretend otherwise. We do not hold stock — your order goes to the
        supplier who ships it, usually within a couple of hours.
      </p>

      <Sec toc={t} id="before">
        <p>
          If your order has not been dispatched, you can cancel it in full or in part, free of charge. There is no fee and
          no reason required.
        </p>
        <p>
          <b>The window is short, and here is why.</b> We do not hold stock ourselves. When you place an order it goes to
          the supplier who stocks that item, usually within 2 hours, and once they have picked and packed it we often cannot
          stop it leaving. So the honest position is this:
        </p>
        <Table
          head={["When you tell us", "What happens"]}
          rows={[
            ["Within 2 hours of ordering", "We can almost always cancel"],
            ["After 2 hours, before dispatch", "We will try, and tell you straight away whether we managed it"],
            ["After dispatch", "We cannot stop it — see section 2"],
          ]}
        />
        <p>
          We will never charge you for trying. If we cannot cancel in time, we tell you and treat it as a return instead, at
          no cost to you.
        </p>
      </Sec>

      <Sec toc={t} id="shipped">
        <p>
          Once a parcel is with the carrier we cannot recall it. You have two options, and both get your money back in full.
        </p>
        <p>
          <b>Refuse the delivery.</b> If it has not arrived yet, decline it at the door or ask the carrier to return it. It
          comes back to us and we refund you — no label needed and nothing to pay.
        </p>
        <p>
          <b>Return it when it arrives.</b> Returns are free within {returnDays(p)} days of delivery. Start the return from{" "}
          <Link href={ACCOUNT_ORDERS}>Your orders</Link>, or from the <Link href="/help?t=contact">Help page</Link> if you
          ordered as a guest, and we email you a prepaid label.
        </p>
        <p>
          Either way you pay nothing and you get the full amount back, including any shipping you paid. The only difference
          from cancelling is timing — a return takes a few days longer because the item has to travel back.
        </p>
        <p>
          Full details are in our <Link href="/help?t=returns">Return &amp; refund policy</Link>.
        </p>
      </Sec>

      <Sec toc={t} id="suppliers">
        <p>
          If your order contains items stocked by different suppliers, it ships as more than one parcel. That means each part
          has its own timeline, and you can cancel them separately.
        </p>
        <p>
          So you may find that one item cancels and another does not — one supplier had not packed it yet, the other had.
          That is not us being inconsistent; it is two different warehouses moving at different speeds.
        </p>
        <p>
          When you ask to cancel, tell us whether you want the whole order or just part of it. If you cancel part, the rest
          continues and you are only charged for what ships.
        </p>
        <p>
          If a cancellation takes your order below the {freeOver(p)} free shipping threshold, we will not charge you shipping
          retrospectively. The order keeps the terms it had when you placed it.
        </p>
      </Sec>

      <Sec toc={t} id="custom">
        <p>
          Some products are made after you order them rather than taken off a shelf — printed apparel and personalized
          items, for example. These are marked clearly on the product page before you buy.
        </p>
        <p>
          <b>For these, the cancellation window is 1 hour,</b> because production starts almost immediately and once a
          design is printed the item cannot be sold to anyone else.
        </p>
        <p>
          After that hour we cannot cancel, and because the item is made for you it is not returnable unless it arrives
          faulty, damaged or different from what you ordered. In those cases you are fully covered — see our{" "}
          <Link href="/help?t=returns">Return &amp; refund policy</Link>.
        </p>
        <p>If you are unsure whether something is made to order, check the product page or ask us before you buy.</p>
      </Sec>

      <Sec toc={t} id="we-cancel">
        <p>Occasionally we have to cancel. When that happens you are never charged, and we always email you to explain.</p>
        <Table
          head={["Why", "What we do"]}
          rows={[
            ["The item is out of stock after all", "Cancel that item, refund it, and tell you whether it is coming back"],
            [
              "A price was shown incorrectly",
              "Contact you before shipping with the correct price, and you choose whether to proceed or cancel",
            ],
            ["Payment could not be taken", "No order is created and no stock is held — you can simply try again"],
            [
              "A fraud or verification check flags the order",
              "A person reviews it. If we cancel, we refund in full and tell you how to resolve it",
            ],
            ["The delivery address cannot be reached", "Contact you to correct it before cancelling"],
            ["The supplier cannot fulfil", "Refund you in full, and offer an alternative where we have one"],
          ]}
        />
        <p>
          We may also limit quantities on a single item, so that one order does not take everything available. If we reduce
          a quantity, we tell you first and you can cancel the rest if you would rather.
        </p>
        <p>If we cancel after taking payment, your refund is processed the same day we cancel.</p>
      </Sec>

      <Sec toc={t} id="refunds">
        <p>
          <b>You get everything back.</b> The item price, the sales tax, and any shipping you paid. Cancelling costs you
          nothing.
        </p>
        <p>
          <b>Where it goes.</b> Back to the card or payment method you used. We cannot refund to a different card or send a
          check.
        </p>
        <p>
          <b>How long.</b> We process the refund within 5–7 business days of cancelling. Your bank then takes its own time to
          show it — usually a few days more, sometimes up to a full billing cycle.
        </p>
        <p>
          <b>If you were never charged.</b> When a cancellation happens before payment is captured, you may see a pending
          authorization on your statement rather than a charge. That is your bank holding the amount, not us taking it, and
          it drops off on its own within a few business days. We cannot speed that up — only your bank can.
        </p>
        <p>
          <b>Partial cancellations</b> are refunded for the cancelled items only, with tax recalculated on what remains.
        </p>
        <p>If a refund has not appeared after 10 business days, email us with your order number and we will chase it.</p>
      </Sec>

      <Sec toc={t} id="how">
        <p>
          <b>If you have an account:</b> go to <Link href={ACCOUNT_ORDERS}>Your orders</Link>, find the order and select
          Cancel. If the Cancel button is still showing, we can almost certainly stop it.
        </p>
        <p>
          <b>If you ordered as a guest:</b> email <Mail /> from the address you used, or use the{" "}
          <Link href="/help?t=contact">contact form</Link>.
        </p>
        <p>
          <b>Either way, include:</b>
        </p>
        <ul>
          <li>Your order number</li>
          <li>Whether you want to cancel the whole order or specific items</li>
          <li>The email address on the order</li>
        </ul>
        <p>
          <b>What happens next.</b> We reply within one business day, and much faster during business hours. Speed matters
          here, so if your order is recent, email rather than waiting for a form response.
        </p>
        <p>
          You do not need to give a reason. If you want to tell us why, it helps us improve, but it is never required.
        </p>
      </Sec>
    </>
  );
}

/* ================================================================ Privacy */

const PRIVACY_TOC = [
  ["short", "The short version"],
  ["who", "1. Who we are"],
  ["collect", "2. What we collect"],
  ["use", "3. How we use your information"],
  ["share", "4. Who we share it with"],
  ["cookies", "5. Cookies"],
  ["rights", "6. Your rights and choices"],
  ["states", "7. US state privacy rights"],
  ["retention", "8. How long we keep it, and how we protect it"],
  ["children", "9. Children"],
  ["changes", "10. Changes to this policy"],
  ["contact", "11. Contact us"],
] as const;

export function PrivacyPolicy() {
  const t = PRIVACY_TOC;
  return (
    <>
      <Head
        title="Privacy policy"
        lead="How we collect, use, share and protect your personal information — and the choices you have."
        callout={
          <>
            If you read nothing else, read the short version below. Your name and address go to the supplier who ships your
            order — we work with specialist suppliers rather than holding stock ourselves.
          </>
        }
      />
      <Contents toc={t} />
      <Short toc={t}>
        <Pt>We collect what we need to take your order, deliver it and support you afterwards.</Pt>
        <Pt>
          <b>Your name and address go to the supplier who ships your order.</b> We work with specialist suppliers rather
          than holding stock ourselves, so they need your delivery details to send your parcel.
        </Pt>
        <Pt>We never see your full card number. Our payment provider handles that.</Pt>
        <Pt>We do not sell your personal information, and we do not share it with advertisers.</Pt>
        <Pt>You can ask to see, correct or delete your data at any time, and we will not treat you differently for asking.</Pt>
      </Short>

      <Sec toc={t} id="who">
        <p>
          Ecommerce Collections is an online store operated by Ecommerce Collections LLC, based in Raleigh, North Carolina.
          We sell clothing, home and kitchen goods, consumer electronics and other categories, and we ship to all 50 US
          states and the District of Columbia. We do not currently ship internationally.
        </p>
        <p>
          This policy covers the information we collect through {SITE} and when you contact us. It does not cover other
          companies’ websites that we may link to.
        </p>
        <p>
          We work with a selected group of suppliers who hold the stock and ship orders on our behalf. You buy from us, we
          support you, and a supplier sends the parcel. That arrangement affects how your information moves, so we have set
          it out plainly in <a href="#share">section 4</a>.
        </p>
      </Sec>

      <Sec toc={t} id="collect">
        <h3>Information you give us</h3>
        <Table
          head={["What", "Examples", "Why we need it"]}
          rows={[
            ["Contact details", "Name, email address, phone number", "Sending order updates, account access, answering support questions"],
            ["Addresses", "Delivery and billing address", "Getting your parcel to you and calculating sales tax correctly"],
            [
              "Payment details",
              "Card type, last four digits, billing ZIP code",
              "Taking payment. We never receive or store your full card number — our payment provider handles it directly",
            ],
            ["Order history", "What you bought, returns, cancellations", "Your orders page, processing returns and refunds"],
            ["Messages", "Emails and contact form submissions", "Answering your questions and keeping a record of what was agreed"],
            ["Marketing preferences", "Whether you opted in to emails", "Making sure we only email you if you asked us to"],
          ]}
        />
        <h3>Information we collect automatically</h3>
        <p>
          When you browse the store we collect your IP address, device and browser type, the pages you view and what you add
          to your cart. Some of this uses cookies — see <a href="#cookies">section 5</a>.
        </p>
        <p>
          We use this to keep the site working, remember your cart between visits, and understand which pages are useful. It
          is not used to build an advertising profile of you.
        </p>
        <h3>Information from other sources</h3>
        <p>
          We receive delivery updates from carriers, and fraud and verification signals from our payment provider. If you
          choose to sign in using a third-party account, we receive your name and email address from that service — nothing
          more.
        </p>
        <h3>What we do not collect</h3>
        <p>
          We do not ask for your date of birth, social security number, or any special category information such as health
          or biometric data.
        </p>
      </Sec>

      <Sec toc={t} id="use">
        <p>We use your information to:</p>
        <ul>
          <li>
            <b>Process and deliver your order</b> — passing your delivery details to the supplier shipping it, and to the
            carrier
          </li>
          <li>
            <b>Handle returns, exchanges and refunds</b>
          </li>
          <li>
            <b>Run your account</b> — saving your addresses and order history, remembering your cart
          </li>
          <li>
            <b>Send you order messages</b> — confirmation, dispatch, delivery and return updates
          </li>
          <li>
            <b>Answer your questions</b> when you contact support
          </li>
          <li>
            <b>Prevent fraud</b> and protect our customers and our business
          </li>
          <li>
            <b>Understand how the store is used</b> so we can improve it
          </li>
          <li>
            <b>Send you marketing emails</b> — only if you have opted in
          </li>
        </ul>
        <h3>Order messages and marketing are different</h3>
        <p>
          Order messages tell you what is happening with something you bought. You cannot turn these off while you have an
          open order, because you need them.
        </p>
        <p>
          Marketing emails are optional. You only get them if you asked, everyone has an unsubscribe link, and unsubscribing
          takes effect immediately and does not affect your order messages.
        </p>
        <h3>We do not use your data for automated decisions</h3>
        <p>
          Nothing about your order is decided by automated profiling. If our payment provider flags a transaction as
          potentially fraudulent, a person reviews it before we cancel anything.
        </p>
      </Sec>

      <Sec toc={t} id="share">
        <h3>Suppliers who ship your order</h3>
        <p>This is the one most stores leave vague, so we will be direct about it.</p>
        <p>
          <b>We do not hold stock.</b> When you order, we send the supplier who stocks that item the information they need to
          ship it: your name, delivery address, phone number where the carrier requires one, and what you ordered.
        </p>
        <p>
          They do not receive your payment details, your email marketing preferences or your wider order history. They may
          only use your details to fulfil and, where relevant, to process a return. They are not permitted to market to you
          or to pass your details on.
        </p>
        <p>
          If your order contains items from more than one supplier, each receives only the part of the order they are
          shipping.
        </p>
        <h3>Companies that work for us</h3>
        <Table
          head={["Who", "What they do", "What they receive"]}
          rows={[
            [
              "Payment provider",
              "Takes payment and screens for fraud",
              "Your card and billing details, directly — we never see the full card number",
            ],
            ["Shipping carriers", "Deliver your parcel", "Name, address and contact number"],
            ["Email provider", "Sends order and marketing emails", "Name and email address"],
            ["Hosting and site infrastructure", "Runs the store", "Technical data needed to serve the site"],
            ["Analytics", "Tells us which pages are used", "Usage data, not your name"],
            ["Sales tax service", "Calculates the correct tax", "Delivery address and order value"],
          ]}
        />
        <p>Each of these may only use your information to provide that service to us.</p>
        <h3>Legal reasons</h3>
        <p>
          We will share information where the law requires it, or where it is necessary to protect the rights, property or
          safety of our customers, our suppliers or our business — for example in a fraud investigation.
        </p>
        <h3>If the business changes hands</h3>
        <p>
          If we are involved in a merger, acquisition or sale of assets, customer information may transfer as part of that.
          We will tell you before it happens and before any new policy applies to your data.
        </p>
        <h3 id="dns">What we do not do</h3>
        <Note>
          <b>We do not sell your personal information</b> — not for money and not for anything else of value. We do not
          share your information with advertisers, run targeted advertising, operate advertising pixels or take part in
          cross-site tracking. If that ever changes we will update this policy and give you an opt-out before we start.
        </Note>
      </Sec>

      <Sec toc={t} id="cookies">
        <p>Cookies are small files stored on your device. We use them for three things.</p>
        <ul>
          <li>
            <b>Essential cookies</b> keep you signed in, remember what is in your cart and keep checkout secure. The store
            cannot work without these, so they cannot be turned off.
          </li>
          <li>
            <b>Preference cookies</b> remember choices such as your delivery region, so you do not set them again on every
            visit.
          </li>
          <li>
            <b>Analytics cookies</b> tell us which pages people use and where they run into trouble. We use these in
            aggregate — they tell us that a page is confusing, not that you in particular were confused.
          </li>
        </ul>
        <p>We do not use advertising or cross-site tracking cookies.</p>
        <p>
          You can clear or block cookies in your browser settings. Blocking essential cookies will stop checkout from
          working.
        </p>
      </Sec>

      <Sec toc={t} id="rights">
        <p>You can ask us to:</p>
        <ul>
          <li>
            <b>Show you</b> what personal information we hold about you
          </li>
          <li>
            <b>Correct</b> anything that is wrong
          </li>
          <li>
            <b>Delete</b> your personal information
          </li>
          <li>
            <b>Send you a copy</b> in a portable format you can take elsewhere
          </li>
          <li>
            <b>Stop marketing emails</b> — or just use the unsubscribe link
          </li>
          <li>
            <b>Close your account</b>
          </li>
        </ul>
        <h3>How to ask</h3>
        <p>
          <b>Email <Mail /> with what you want.</b> If you have an account, send it from the address on that account so we
          can recognize you. If you do not, we will email the address you used on your order to confirm it is you — we will
          not ask for identity documents.
        </p>
        <p>
          <b>We respond within 45 days.</b> If a request is complicated we may take up to a further 45 days, and we will tell
          you before we do.
        </p>
        <h3>Things worth knowing</h3>
        <ul>
          <li>
            <b>We will not treat you differently</b> for exercising any of these rights. No worse prices, no reduced service.
          </li>
          <li>
            <b>Someone can ask on your behalf.</b> An authorized agent may submit a request if they provide written
            permission from you.
          </li>
          <li>
            <b>Deletion has limits.</b> We must keep records of completed orders for tax and accounting — see{" "}
            <a href="#retention">section 8</a>. If you ask us to delete your data, we remove your account and contact details
            and keep only the order record we are legally required to hold.
          </li>
          <li>
            <b>If we say no,</b> we will tell you why and how to appeal.
          </li>
        </ul>
      </Sec>

      <Sec toc={t} id="states">
        <p>
          Several states give residents specific privacy rights, including California, Colorado, Connecticut, Virginia, Utah,
          Texas and Oregon. If you live in one of them, the rights in <a href="#rights">section 6</a> apply to you under
          that law, and you exercise them the same way.
        </p>
        <h3>Appeals</h3>
        <p>
          If we refuse a request, reply to our decision email and we will reconsider. If you are still not satisfied, you may
          complain to your state attorney general.
        </p>
        <h3>For California residents</h3>
        <p>
          In the past 12 months we have collected the categories of personal information listed in{" "}
          <a href="#collect">section 2</a>, for the purposes in <a href="#use">section 3</a>, and disclosed them to the
          recipients in <a href="#share">section 4</a>.
        </p>
        <p>
          <b>
            We have not sold personal information, and we have not shared it for cross-context behavioral advertising.
          </b>{" "}
          We do not use or disclose sensitive personal information for any purpose beyond providing the service you asked
          for, so the right to limit its use does not arise.
        </p>
        <p>We keep a record of privacy requests and our responses for 24 months.</p>
      </Sec>

      <Sec toc={t} id="retention">
        <h3>How long</h3>
        <Table
          head={["Information", "How long we keep it"]}
          rows={[
            ["Account details", "While your account is open, then 30 days after you close it"],
            ["Order and payment records", "7 years, because tax and accounting law requires it"],
            ["Support messages", "2 years from the last message"],
            [
              "Marketing preferences",
              "Until you unsubscribe, plus a record that you did so — that record is how we avoid emailing you again",
            ],
            ["Analytics data", "14 months, then deleted or anonymized"],
          ]}
        />
        <p>When we no longer need something, we delete it or strip out anything that identifies you.</p>
        <h3>How we protect it</h3>
        <ul>
          <li>Everything you send us travels over an encrypted connection (HTTPS)</li>
          <li>
            Card payments are handled by a provider that meets PCI DSS standards — full card numbers never reach our systems
          </li>
          <li>Access to customer data is limited to the people who need it to do their job</li>
          <li>Suppliers and service providers are contractually required to protect the data we pass them</li>
        </ul>
        <p>
          <b>Honestly, though: no system is completely secure.</b> Please use a strong password you do not use anywhere else,
          and tell us immediately at <Mail to={PRIVACY_EMAIL} /> if you think someone has accessed your account. If a breach
          affects your personal information, we will notify you and the relevant authorities as the law requires.
        </p>
      </Sec>

      <Sec toc={t} id="children">
        <p>
          Our store is meant for adults. It is not directed at children under 13, and we do not knowingly collect personal
          information from them.
        </p>
        <p>
          If you are a parent or guardian and believe your child has given us information, email <Mail /> and we will delete
          it.
        </p>
        <p>
          We also do not sell or share the personal information of anyone under 16 — which is straightforward for us,
          because we do not sell or share personal information at all.
        </p>
      </Sec>

      <Sec toc={t} id="changes">
        <p>
          We will update this policy as the business changes — for example if we start advertising, add marketplace sellers
          or begin shipping internationally.
        </p>
        <p>
          <b>When we do, we change the date at the top.</b> If the change is significant, we will tell you by email or with
          a notice on the site before it takes effect, so you have time to object or close your account.
        </p>
        <p>We will not apply a materially different policy to information we already hold without telling you first.</p>
      </Sec>

      <Sec toc={t} id="contact">
        <Facts
          label="Privacy contact details"
          rows={[
            ["Privacy questions and requests", <Mail key="p" />],
            ["Everything else", <Mail key="m" />],
            ["By post", ADDRESS],
          ]}
        />
        <p>We aim to reply within one business day, and we respond formally to privacy requests within 45 days.</p>
      </Sec>
    </>
  );
}

/* ================================================================ Terms & Conditions */

const TERMS_TOC = [
  ["short", "The short version"],
  ["accept", "1. Who we are, and accepting these terms"],
  ["account", "2. Eligibility and your account"],
  ["orders", "3. Orders, pricing and availability"],
  ["suppliers", "4. Suppliers, and who you are buying from"],
  ["payment", "5. Payment"],
  ["shipping", "6. Shipping and delivery"],
  ["returns", "7. Cancellation, returns and refunds"],
  ["products", "8. Product information, images and reviews"],
  ["promotions", "9. Promotions and discount codes"],
  ["use", "10. Acceptable use"],
  ["content", "11. Our content"],
  ["copyright", "12. Copyright complaints"],
  ["disclaimers", "13. Disclaimers"],
  ["liability", "14. Limitation of liability"],
  ["disputes", "15. Disputes"],
  ["law", "16. Governing law"],
  ["changes", "17. Changes to these terms"],
  ["termination", "18. Suspension and termination"],
  ["general", "19. General"],
  ["contact", "20. Contact us"],
] as const;

export function TermsPolicy({ p }: { p: Policy | null }) {
  const t = TERMS_TOC;
  const days = `${returnDays(p)} days`;
  return (
    <>
      <Head
        title="Terms & conditions"
        lead="The agreement between you and us when you use our website or buy from us."
        callout={
          <>
            Please read <a href="#liability">section 14</a> on liability and <a href="#disputes">section 15</a> on
            disputes carefully. They affect your legal rights.
          </>
        }
      />
      <Contents toc={t} />
      <Short toc={t}>
        <Pt>You must be 18 or older, or shopping with a parent or guardian.</Pt>
        <Pt>
          <b>We are the seller.</b> Our suppliers ship your order, but your contract is with us and we handle support,
          returns and refunds.
        </Pt>
        <Pt>Prices are in US dollars and exclude sales tax and shipping until checkout.</Pt>
        <Pt>Free returns within {days}, and free cancellation before your order ships.</Pt>
        <Pt>
          If something goes wrong, talk to us first — see <a href="#disputes">section 15</a>.
        </Pt>
      </Short>
      <p>This summary is for convenience only. The sections below are what actually applies.</p>

      <Sec toc={t} id="accept">
        <p>
          Ecommerce Collections is operated by Ecommerce Collections LLC, a company registered in North Carolina, with its
          principal place of business at {ADDRESS}.
        </p>
        <p>
          These terms apply whenever you visit or buy from {SITE} (the “store”). By using the store you agree to these terms
          and to our <Link href="/help?t=privacy">Privacy policy</Link>. If you do not agree, please do not use the store.
        </p>
        <p>
          Our <Link href="/help?t=cancellation">Cancellation policy</Link>,{" "}
          <Link href="/help?t=returns">Return &amp; refund policy</Link>,{" "}
          <Link href="/help?t=shipping">Shipping &amp; delivery policy</Link> and{" "}
          <Link href="/help?t=privacy">Privacy policy</Link> form part of these terms. Where any of those conflicts with
          this document, the specific policy applies.
        </p>
      </Sec>

      <Sec toc={t} id="account">
        <ul>
          <li>You must be at least 18 years old, or using the store with the involvement of a parent or guardian.</li>
          <li>You do not need an account to buy — you can check out as a guest.</li>
          <li>If you create an account, keep your password private. You are responsible for activity on your account.</li>
          <li>Give us accurate information and keep it up to date. We may cancel orders placed with incorrect details.</li>
          <li>We may suspend or close accounts used for fraud, abuse or breach of these terms.</li>
        </ul>
        <p>If we close your account while you have an open order, we will still fulfil or refund that order.</p>
      </Sec>

      <Sec toc={t} id="orders">
        <p>
          <b>Your order is an offer to buy.</b> We accept it when we dispatch the item and send you a shipping confirmation.
          Until then no contract exists, which means we can decline an order and you can cancel it freely.
        </p>
        <p>
          Prices are shown in US dollars and exclude sales tax and shipping, both of which are calculated at checkout once we
          know your delivery address.
        </p>
        <p>
          <b>Pricing and stock errors.</b> We work hard to show accurate prices and availability, but errors happen. If an
          item is priced incorrectly or turns out to be unavailable, we will contact you before shipping. You can then
          confirm at the correct price or cancel at no cost. We will never charge you more than the price you were shown
          without asking you first.
        </p>
        <p>
          <b>Quantity limits.</b> We may limit the quantity of any item per customer or per order. If we reduce a quantity we
          will tell you before shipping.
        </p>
      </Sec>

      <Sec toc={t} id="suppliers">
        <Note>
          <b>You buy from Ecommerce Collections.</b> A supplier ships your parcel, but your contract, your support and your
          refund all sit with us.
        </Note>
        <p>
          We work with a selected group of suppliers who hold the stock and dispatch orders on our behalf. This means a few
          practical things:
        </p>
        <ul>
          <li>
            <b>We are the seller of record.</b> You never need to contact a supplier directly, and we will never ask you to.
          </li>
          <li>
            <b>Orders may arrive in more than one parcel</b> if they contain items from different suppliers. You are not
            charged extra for this, and each parcel is tracked separately.
          </li>
          <li>
            <b>Returns may go to different addresses,</b> because an item returns to the supplier who shipped it. We always
            send you the correct label.
          </li>
          <li>
            <b>Delivery estimates vary by item,</b> because suppliers work to different timescales. Each product page shows
            its own estimate.
          </li>
        </ul>
        <p>
          Our standards for suppliers, including dispatch times and returns handling, are our responsibility to enforce. If a
          supplier lets you down, that is our problem to fix, not yours.
        </p>
      </Sec>

      <Sec toc={t} id="payment">
        <p>We accept all major debit and credit cards.</p>
        <p>
          Your payment method is authorized when you place the order and charged when the order is dispatched. If
          authorization fails, no order is created and no stock is reserved.
        </p>
        <p>Card details are handled directly by our payment provider. We never receive or store your full card number.</p>
        <p>
          <b>Sales tax is calculated at checkout</b> based on your delivery address and what you are buying. Rules differ by
          state and by product category — clothing in particular is taxed differently in different states — so the amount
          can vary between orders.
        </p>
      </Sec>

      <Sec toc={t} id="shipping">
        <p>
          We ship to all 50 US states and the District of Columbia. We do not currently ship internationally, to PO boxes or
          to APO and FPO addresses. Shipping is free on orders over {freeOver(p)}. Below that, the shipping cost is shown at
          checkout before you pay.
        </p>
        <p>
          <b>Delivery dates are estimates, not guarantees.</b> Carriers occasionally run late for reasons outside our
          control. If a parcel is significantly delayed, contact us and we will chase it or refund you.
        </p>
        <p>
          Risk of loss passes to you on delivery. If a parcel is lost or shows as delivered but has not arrived, tell us and
          we will investigate and make it right.
        </p>
        <p>
          Full rates and timescales are in our <Link href="/help?t=shipping">Shipping &amp; delivery policy</Link>.
        </p>
      </Sec>

      <Sec toc={t} id="returns">
        <p>
          <b>Cancellation.</b> You can cancel free of charge before your order ships. Because suppliers dispatch quickly,
          that window is short — see our <Link href="/help?t=cancellation">Cancellation policy</Link> for the detail.
        </p>
        <p>
          <b>Returns.</b> Most items can be returned free within {days} of delivery, provided they are unused and in their
          original packaging with any tags attached.
        </p>
        <p>
          <b>Non-returnable items</b> include perishable food, personal care products opened for hygiene reasons, and custom
          or personalized items unless faulty. These are marked on the product page.
        </p>
        <p>
          <b>Faulty, damaged or incorrect items</b> are always covered, regardless of the return window, and we pay all
          costs.
        </p>
        <p>
          Our <Link href="/help?t=returns">Return &amp; refund policy</Link> sets out the full process and forms part of
          these terms.
        </p>
      </Sec>

      <Sec toc={t} id="products">
        <p>
          We describe products as accurately as we can, using information from our suppliers. Colors may vary slightly
          between your screen and the physical product.
        </p>
        <p>
          Where a product carries a manufacturer’s warranty, the details are on the product page. That warranty is between
          you and the manufacturer; our own returns rights apply separately and in addition.
        </p>
        <p>
          <b>Reviews, where offered, are the opinions of the customers who wrote them, not ours.</b> By posting a review you
          confirm it is your honest opinion and does not contain personal information, offensive material, advertising or
          anything unlawful. You give us permission to display, edit for length and remove it.
        </p>
      </Sec>

      <Sec toc={t} id="promotions">
        <p>Discount codes are subject to the conditions published with them. Unless stated otherwise:</p>
        <ul>
          <li>One code per order</li>
          <li>Codes have no cash value and cannot be exchanged for money</li>
          <li>Codes cannot be applied retrospectively to an order already placed</li>
          <li>We may withdraw or amend a promotion at any time, though this will not affect orders already placed</li>
        </ul>
        <p>If a code is used fraudulently or in breach of its conditions, we may cancel the affected order and refund it.</p>
      </Sec>

      <Sec toc={t} id="use">
        <p>Please use the store as it is intended. You agree not to:</p>
        <ul>
          <li>Access it in ways we have not authorized, or attempt to interfere with its security</li>
          <li>Use automated tools to scrape, copy or monitor the store</li>
          <li>Place orders fraudulently, or using someone else’s payment method</li>
          <li>Resell items bought from us in commercial quantities without our agreement</li>
          <li>Use the store for anything unlawful, or to harass anyone</li>
        </ul>
        <p>We may suspend access or cancel orders where we reasonably believe this section has been breached.</p>
      </Sec>

      <Sec toc={t} id="content">
        <p>
          The design, text, photographs, logos, graphics and software of the store belong to us or to our licensors and are
          protected by copyright, trademark and other laws.
        </p>
        <p>
          You may use the store for personal shopping. You may not copy, reproduce, republish or exploit our content
          commercially without our written permission.
        </p>
        <p>Product images and descriptions may also be subject to supplier or manufacturer rights.</p>
      </Sec>

      <Sec toc={t} id="copyright">
        <p>If you believe material on the store infringes your copyright, email <Mail /> with:</p>
        <ul>
          <li>A description of the work you say has been infringed</li>
          <li>The URL of the material you are complaining about</li>
          <li>Your contact details</li>
          <li>
            A statement that you believe in good faith the use is not authorized, and that the information you have given is
            accurate
          </li>
        </ul>
        <p>
          We will investigate and, where appropriate, remove the material. We may also pass your notice to the supplier who
          provided it.
        </p>
      </Sec>

      <Sec toc={t} id="disclaimers">
        <p>
          The store is provided on an “as is” and “as available” basis. To the fullest extent permitted by law, we disclaim
          implied warranties of merchantability, fitness for a particular purpose and non-infringement.
        </p>
        <p>We do not warrant that the store will be uninterrupted or error free, though we work to keep it available.</p>
        <p>
          <b>
            Nothing in these terms limits any rights you have under consumer protection law that cannot be waived.
          </b>{" "}
          Some states do not allow certain disclaimers, so parts of this section may not apply to you.
        </p>
      </Sec>

      <Sec toc={t} id="liability">
        <p>
          To the fullest extent permitted by law, we are not liable for indirect, incidental, special, consequential or
          punitive damages, or for lost profits, arising from your use of the store.
        </p>
        <p>
          <b>Our total liability for any claim relating to an order is limited to the amount you paid for that order.</b>
        </p>
        <p>
          This limitation does not apply to liability that cannot be limited by law, including for death or personal injury
          caused by negligence, or for fraud.
        </p>
      </Sec>

      <Sec toc={t} id="disputes">
        <p>
          <b>Talk to us first.</b> Most problems are solved quickly by email. Please contact <Mail /> before starting any
          formal process, and give us 30 days to resolve it.
        </p>
      </Sec>

      <Sec toc={t} id="law">
        <p>
          These terms and any dispute arising from them are governed by the laws of the State of North Carolina and
          applicable US federal law, without regard to conflict of law principles.
        </p>
      </Sec>

      <Sec toc={t} id="changes">
        <p>
          We may update these terms as the business changes. The version in effect when you place an order is the version
          that applies to that order.
        </p>
        <p>
          We will change the date at the top when we update them, and we will give notice of significant changes by email or
          on the site before they take effect.
        </p>
      </Sec>

      <Sec toc={t} id="termination">
        <p>You may stop using the store at any time, and you can close your account by emailing us.</p>
        <p>
          We may suspend or withdraw access where you breach these terms, where we suspect fraud, or where we are required to
          by law. If we do so while you have an open order, we will still fulfil or refund it.
        </p>
      </Sec>

      <Sec toc={t} id="general">
        <p>
          <b>Severability.</b> If any part of these terms is found unenforceable, the rest continues to apply.
        </p>
        <p>
          <b>No waiver.</b> If we do not enforce a right immediately, we do not give it up.
        </p>
        <p>
          <b>Events outside our control.</b> We are not liable for failures caused by events beyond our reasonable control,
          including carrier failures, supplier insolvency, severe weather or interruptions to payment or hosting services.
          Where such an event prevents us fulfilling an order, we will cancel and refund it.
        </p>
        <p>
          <b>Assignment.</b> You may not transfer your rights under these terms. We may transfer ours in connection with a
          merger, acquisition or sale of the business, on notice to you.
        </p>
        <p>
          <b>Entire agreement.</b> These terms, together with the policies referenced in <a href="#accept">section 1</a>,
          are the whole agreement between us regarding the store.
        </p>
      </Sec>

      <Sec toc={t} id="contact">
        <Facts
          label="Contact details"
          rows={[
            ["General and order questions", <Mail key="g" />],
            ["Legal and copyright notices", <Mail key="l" />],
            ["Privacy", <Mail key="p" to={PRIVACY_EMAIL} />],
            ["By post", ADDRESS],
          ]}
        />
      </Sec>
    </>
  );
}
