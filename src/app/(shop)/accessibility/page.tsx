import type { Metadata } from "next";
import Link from "next/link";
import { DayloraInfoPage } from "@/components/daylora/shop/DayloraInfoPage";

export const metadata: Metadata = { title: "Accessibility · Ecommerce Collections" };

export default function AccessibilityPage() {
  return (
    <DayloraInfoPage
      eyebrow="Legal"
      title="Accessibility at Ecommerce Collections"
      intro="We want people with disabilities to be able to browse products, place orders, and get support on Ecommerce Collections. If a page or feature gets in your way, please let us know. You can also ask for help with what you were trying to do."
      sections={[
        {
          title: "Get help with the store",
          body: (
            <p>
              If you have trouble using the store with a keyboard or screen reader, reading product information,
              choosing an option, or completing checkout, use our <Link href="/help?t=contact">contact form</Link> or
              email <a href="mailto:connect@ecommercecollections.com">connect@ecommercecollections.com</a>. If the form
              itself is hard to use, you can contact us by email.
            </p>
          ),
        },
        {
          title: "Report an accessibility issue",
          body: (
            <>
              <p>
                Tell us which part of the site caused a problem and what you were trying to do. If you’re comfortable
                sharing them, these details can help us understand the issue:
              </p>
              <ul>
                <li>The page address or product name.</li>
                <li>What happened and what you expected to happen.</li>
                <li>The device, browser, or assistive technology you were using, if relevant.</li>
                <li>A preferred way for us to contact you and any help you need with the task.</li>
              </ul>
              <p>Please leave passwords and payment card details out of your message.</p>
            </>
          ),
        },
        {
          title: "What happens after you contact us",
          body: (
            <>
              <p>
                Your report helps us understand what went wrong and where the site needs improvement. We may ask for
                more details about the issue. If you need help completing a task, please mention that in your message
                so we can look for another way to help.
              </p>
              <p><Link href="/help">Visit the Help Center</Link> for general questions about orders, shipping, and returns.</p>
            </>
          ),
        },
      ]}
    />
  );
}
