import type { Metadata } from "next";
import Link from "next/link";
import { DayloraInfoPage } from "@/components/daylora/shop/DayloraInfoPage";

export const metadata: Metadata = { title: "About us · Ecommerce Collections" };

export default function AboutPage() {
  return (
    <DayloraInfoPage
      eyebrow="Company"
      title="About Ecommerce Collections"
      intro="Some days you know exactly what you need, like a new set of dish towels. Other days you’re browsing for a gift or looking for something to hang on an empty wall. We built Ecommerce Collections for both kinds of shopping. It’s one online store for shoppers in the United States, with everyday essentials and plenty to explore."
      introAction={<Link href="/catalog" className="link">Explore the store</Link>}
      sections={[
        {
          title: "What you’ll find here",
          body: (
            <p>
              Our catalog brings together products from different suppliers, from kitchen essentials and wall art to
              clothing, accessories, electronics, and beauty products. You can{" "}
              <Link href="/catalog?dept=home-kitchen">start with Home &amp; Kitchen</Link> or search for a specific item
              and see what’s available across the store.
            </p>
          ),
        },
        {
          title: "Knowing what you’re buying",
          body: (
            <p>
              Good shopping starts with knowing what you’re getting. The photos should help you picture the item.
              Options like size, color, or material should be clear, and you should be able to see what your choice
              costs before you order. Those are the details we pay attention to as we build the store.
            </p>
          ),
        },
        {
          title: "Selling with us",
          body: (
            <p>
              We work with suppliers to give shoppers more choice. If you run a business and want to reach customers
              through Ecommerce Collections, <Link href="/sell">see how selling works</Link> and learn how to apply.
            </p>
          ),
        },
        {
          title: "Get in touch",
          body: (
            <>
              <p>
                Have a question before you buy, or need help with something you ordered? Visit the{" "}
                <Link href="/help">Help Center</Link>, <Link href="/track">track your order</Link>, or{" "}
                <Link href="/help?t=contact">send us a message</Link>.
              </p>
              <p>
                For job inquiries or company information, visit <Link href="#careers">Careers</Link> or{" "}
                <Link href="#press">Press and media</Link>.
              </p>
            </>
          ),
        },
        {
          id: "careers",
          title: "Careers at Ecommerce Collections",
          body: (
            <>
              <p>
                Ecommerce Collections is building an online store for everyday products. Our work helps shoppers
                find what they’re looking for, helps suppliers bring products to the store, and supports customers
                when they have a question about an order.
              </p>
              <h3>What we work on</h3>
              <ul>
                <li>
                  <strong>Product and engineering.</strong> Build and improve the storefront, seller portal, and tools
                  the team uses to run the store.
                </li>
                <li>
                  <strong>Design.</strong> Make it easier for shoppers and sellers to find information and complete
                  tasks across devices.
                </li>
                <li>
                  <strong>Catalog and supplier operations.</strong> Work with suppliers and review product details,
                  photos, and options before shoppers see them.
                </li>
                <li>
                  <strong>Customer support.</strong> Help shoppers with product questions, orders, delivery, and returns.
                </li>
              </ul>
              <h3>Ask about current openings</h3>
              <p>
                To find out whether there’s an opening that fits your experience, use{" "}
                <Link href="/help?t=contact">Contact us</Link> and start your message with <strong>Careers inquiry</strong>.
                Include the kind of role you’re interested in and a short note about your experience. You can include
                a link to your portfolio or professional profile if it’s relevant.
              </p>
              <p>
                For an active role, check its responsibilities, work location or arrangement, and how to apply.
                Share personal documents only through the application process provided for that role.
              </p>
              <h3>Need help with an application?</h3>
              <p>If you need an accommodation or a different way to apply, mention it when you contact us.</p>
            </>
          ),
        },
        {
          id: "press",
          title: "Press and media",
          body: (
            <>
              <p>
                For questions about Ecommerce Collections, interview requests, or brand assets, email{" "}
                <a href="mailto:connect@ecommercecollections.com">connect@ecommercecollections.com</a>. Include{" "}
                <strong>Media inquiry</strong> in the subject line so we can identify your request.
              </p>
              <h3>About Ecommerce Collections</h3>
              <p>
                Ecommerce Collections is an online store serving shoppers in the United States. The store brings
                together home and kitchen products, clothing, electronics, beauty items, gifts, and other everyday
                goods. Businesses and suppliers can <Link href="/sell">apply to sell through Ecommerce Collections</Link>.
              </p>
              <h3>Media inquiries</h3>
              <p>To help us respond to your request, include:</p>
              <ul>
                <li>Your name and publication or organization.</li>
                <li>The topic you’re covering and any specific questions.</li>
                <li>Whether you’re requesting a comment, interview, company information, or images.</li>
                <li>Your deadline and how to reach you.</li>
              </ul>
              <h3>Logos, images, and screenshots</h3>
              <p>
                If you need a logo, storefront screenshot, or product image, tell us which asset you need, where it
                will appear, and how you plan to use it. If you need a particular file format or size, include that in
                your request. Ask about usage and credit before publishing supplier or product images.
              </p>
              <h3>Storefront and customer support</h3>
              <p>
                For order questions, returns, or account help, use the <Link href="/help">Help Center</Link>.
                For general product information, <Link href="/catalog">browse the catalog</Link>.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
