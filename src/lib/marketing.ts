import { aiText, aiConfigured } from "./ai";
import type { Channel, Lead } from "./types";

const SIGNATURE = `Best regards,
Pranjal Sengupta
PRATECH
editornaitik4@gmail.com
+91 89815 38159`;

const WHATSAPP_SIGNATURE = `— Pranjal, PRATECH
editornaitik4@gmail.com`;

export type OutreachInput = {
  lead: Lead;
  channel: Channel;
  kind: "outreach" | "followup";
  goal?: string;
};

export type OutreachDraft = {
  subject?: string;
  body: string;
  mode: "template" | "ai";
};

function templateSubject(lead: Lead, kind: "outreach" | "followup"): string {
  return kind === "followup"
    ? `Following up: website idea for ${lead.business}`
    : `A website idea for ${lead.business}`;
}

function templateEmail(lead: Lead, kind: "outreach" | "followup", goal?: string): string {
  const idea =
    goal && goal.length > 0
      ? goal
      : "a fast, mobile-first page that shows what you offer and makes it easy for customers to get in touch.";

  if (kind === "followup") {
    return `Hi ${lead.business} team,

Just a quick follow-up on my note about a website for ${lead.business}. I know things get busy, so no pressure at all.

If a new website is not a priority right now, reply "not now" and I will not follow up again. If it is still on your list, I would be happy to send a free one-page mock-up first so you can see the idea before deciding.

${SIGNATURE}`;
  }

  return `Hi ${lead.business} team,

I found ${lead.business} while looking at ${lead.category.toLowerCase()} businesses in ${lead.city}. I build modern websites for local businesses through my studio, PRATECH.

One simple idea for ${lead.business}: ${idea}

Would you be open to a short 10-minute call this week? If it is easier, reply here and I will send a quick mock-up first.

${SIGNATURE}`;
}

function templateWhatsApp(lead: Lead, kind: "outreach" | "followup", goal?: string): string {
  const idea =
    goal && goal.length > 0
      ? goal
      : "a fast, mobile-friendly website with your services and a direct WhatsApp button.";
  if (kind === "followup") {
    return `Hi ${lead.business} team, just a quick follow-up on my website idea for ${lead.business} in ${lead.city}. No pressure at all. If now is not the right time, just say "not now" and I will not message again. ${WHATSAPP_SIGNATURE}`;
  }
  return `Hi ${lead.business} team, I'm Pranjal from PRATECH. I found ${lead.business} in ${lead.city} and had one website idea for you: ${idea} Would you like me to send a free one-page mock-up? ${WHATSAPP_SIGNATURE}`;
}

export async function buildOutreachDraft({ lead, channel, kind, goal }: OutreachInput): Promise<OutreachDraft> {
  const subject = templateSubject(lead, kind);
  if (aiConfigured()) {
    const system = [
      "You write short, honest outreach for PRATECH, a founder-led web studio by Pranjal Sengupta in India.",
      "Rules: never invent facts, reviews, awards, prices or claim you visited the business. No pressure. Short sentences.",
      "For email, start with one line exactly like 'Subject: ...' then a blank line, then the email body of 80 to 130 words.",
      "For WhatsApp, write one short message under 70 words.",
      "Sign as Pranjal, PRATECH, editornaitik4@gmail.com, +91 89815 38159 (email) or '— Pranjal, PRATECH, editornaitik4@gmail.com' (WhatsApp).",
    ].join(" ");
    const prompt = JSON.stringify({
      channel,
      kind: kind === "followup" ? "follow-up message" : "first outreach",
      businessName: lead.business,
      category: lead.category,
      city: lead.city,
      region: lead.region,
      hasWebsite: Boolean(lead.website),
      optionalAngle: goal || "none given",
    });
    const reply = await aiText(system, prompt, 600);
    if (reply) {
      if (channel === "email") {
        const match = reply.match(/^\s*Subject:\s*(.+)\s*$/im);
        const body = (match ? reply.replace(match[0], "") : reply).trim();
        if (body.length > 80) {
          return { subject: match?.[1]?.trim() || subject, body, mode: "ai" };
        }
      } else if (reply.length > 40) {
        return { body: reply.trim(), mode: "ai" };
      }
    }
  }

  if (channel === "whatsapp") {
    return { body: templateWhatsApp(lead, kind, goal), mode: "template" };
  }
  return { subject, body: templateEmail(lead, kind, goal), mode: "template" };
}

export async function buildContentDraft(topicInput: string): Promise<{ title: string; body: string; mode: "template" | "ai" }> {
  const topic = topicInput.trim().slice(0, 100);
  if (topic.length < 2) throw new Error("Enter a topic for the content ideas.");

  const subject = `Content ideas: ${topic}`;
  if (aiConfigured()) {
    const system = [
      "You are the marketing writer for PRATECH, a founder-led web development studio in India by Pranjal Sengupta.",
      "Write practical, honest social content. Never invent reviews, client names, results or fake statistics.",
      "Return: 3 Instagram post ideas (each with a hook and 2 to 4 lines of caption plus 5 hashtags), then 1 email idea with a subject line and 3 short bullet points.",
      "Keep the whole reply under 420 words. Use plain text with short headings.",
    ].join(" ");
    const reply = await aiText(system, `Topic: ${topic}\nAudience: small business owners in India and abroad who need websites.`, 800);
    if (reply && reply.length > 80) {
      return { title: subject, body: reply, mode: "ai" };
    }
  }

  const body = `INSTAGRAM POST 1 — Carousel
Title: 3 simple things a strong ${topic} page needs
Caption: Most business pages lose visitors in the first five seconds. Start with a clear headline, one obvious next step, and proof that you are real and easy to reach. Save this for your next website update.
Hashtags: #PRATECH #WebDesign #SmallBusiness #WebsiteTips #DigitalIndia

INSTAGRAM POST 2 — Behind the build
Title: What a build day looks like at PRATECH
Caption: One brief, one layout, one clear goal: help visitors understand the business without scrolling forever. Today's lesson: fewer sections, better words, faster pages.
Hashtags: #PRATECH #WebDeveloper #BehindTheBuild #FreelanceLife #WebDesignIndia

INSTAGRAM POST 3 — Practical tip
Title: Your WhatsApp link is more useful than you think
Caption: Put a direct WhatsApp button beside your main offer. One tap is easier than a contact form for many customers. Keep the first message short and ask one clear question.
Hashtags: #PRATECH #WhatsAppBusiness #WebTips #SmallBusinessIndia #Websites

EMAIL IDEA
Subject: One small idea for your ${topic}
- Start with what the customer needs to know in the first line.
- Add one clear button: Call, WhatsApp or Book.
- End with a short line that tells them what happens next.

(Made with the built-in template. Connect an AI account in Settings to generate custom ideas.)`;

  return { title: subject, body, mode: "template" };
}
