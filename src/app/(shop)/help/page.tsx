import type { Metadata } from "next";
import { HelpCenter } from "@/components/daylora/help/HelpCenter";
import { helpTopicTitle, isHelpTopic, type HelpTopic } from "@/components/daylora/help/helpTopics";

type Props = { searchParams: { t?: string | string[] } };

const DESCRIPTIONS: Record<HelpTopic, string> = {
  home: "Help center: shipping, returns, FAQs and how to contact us.",
  shipping: "What shipping costs, how long delivery takes, and what happens when something goes wrong.",
  returns: "How to return an item, what you get back, and how long it takes.",
  cancellation: "How to cancel an order, what happens when you do, and when we cannot stop it.",
  faq: "Answers to the questions we hear most about orders, delivery, returns and your account.",
  contact: "Send us a message about an order, a product or a return.",
  privacy: "How we collect, use, share and protect your personal information, and the choices you have.",
  terms: "The agreement between you and us when you use our website or buy from us.",
};

const topicOf = (t: Props["searchParams"]["t"]): HelpTopic => {
  const v = Array.isArray(t) ? t[0] : t;
  return isHelpTopic(v) ? v : "home";
};

export function generateMetadata({ searchParams }: Props): Metadata {
  const topic = topicOf(searchParams.t);
  return { title: helpTopicTitle(topic), description: DESCRIPTIONS[topic] };
}

export default function HelpPage({ searchParams }: Props) {
  return <HelpCenter topic={topicOf(searchParams.t)} />;
}
