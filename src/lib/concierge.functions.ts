import { createServerFn } from "@tanstack/react-start";
import { askAi } from "@/lib/concierge-ai.server";
import { allow, db, memberOf, tierOf, visitor } from "@/lib/members.server";
import { userFromToken } from "@/lib/registry.server";
import { STATUS_LABEL, type PieceStatus } from "@/lib/registry.functions";

const HOUSE = "2348139293216";
type Go = { label: string; panel?: string; to?: string };

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const ORDER_WORD: Record<string, string> = {
  paid: "paid, and waiting for the atelier", in_atelier: "being made", made: "made, and waiting for its checks", verified: "checked and sealed",
  dispatched: "on its way", delivered: "delivered", review: "on hold while KORE checks the payment",
};

const TOPICS: [string, RegExp][] = [
  ["human", /\b(human|person|agent|someone|call|speak|talk)\b/],
  ["lost", /\b(lost|stolen|steal|missing|theft)\b/],
  ["genuine", /\b(genuine|real|fake|authentic|counterfeit|verify|second.?hand)\b/],
  ["transfer", /\b(sell|sold|resell|resale|transfer|gift|give|inherit\w*|heir|pass (it )?on|pass down)\b/],
  ["rebuild", /\b(rebuild|repair|damaged?|torn|tear|hole|fix|broken|stain)\b/],
  ["receipt", /\b(receipt|invoice|certificate|proof)\b/],
  ["order", /\b(order|orders|deliver\w*|ship\w*|dispatch\w*|track\w*|where|arrive|when|courier|paid|payment)\b/],
  ["care", /\b(care|wash\w*|clean\w*|iron|dry|store|fold)\b/],
  ["fit", /\b(size|sizes|fit|measure\w*|chest|waist|length)\b/],
  ["card", /\b(card|pin|qr|sign ?in|log ?in|password|phone)\b/],
  ["member", /\b(member\w*|tier|early|access|reserve|circle|subscription)\b/],
  ["id", /\b(kore id|my id|username|who am i|account)\b/],
  ["pieces", /\b(piece|pieces|own|owner\w*|number|passport|mine)\b/],
];

/** Answers from the customer's own records. No AI is needed for any of these. */
export const askConcierge = createServerFn({ method: "POST" })
  .inputValidator((d: { token?: string | null; question: string }) => d)
  .handler(async ({ data }) => {
    const q = data.question.trim().slice(0, 600);
    if (!q) throw new Error("Ask a question first.");
    const user = await userFromToken(data.token);
    if (!(await allow(`ask:${user?.id ?? visitor().ip}`, 40, 3600))) throw new Error("That is a lot of questions. Try again in a while, or message the house.");
    const text = q.toLowerCase();
    const serial = q.toUpperCase().match(/KORE-[A-Z0-9]+-[A-Z0-9]+-\d+/)?.[0];
    const topic = TOPICS.find(([, r]) => r.test(text))?.[0] ?? null;

    const m = user ? await memberOf(user.id) : null;
    const [orders, pieces, tier, fit] = user
      ? await Promise.all([
          db().from("orders").select("receipt_no, status, created_at, courier, tracking").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10).then((r: any) => r.data ?? []),
          db().from("member_pieces").select("serial, piece_name, colorway, edition_number, edition_total, status, frozen_at, care_instructions, build_count").eq("user_id", user.id).limit(50).then((r: any) => r.data ?? []),
          tierOf(user.id),
          db().from("fit_profiles").select("version, created_at").eq("user_id", user.id).order("version", { ascending: false }).limit(1).maybeSingle().then((r: any) => r.data),
        ])
      : [[], [], null, null];
    const about = serial ? pieces.filter((p: any) => p.serial === serial) : pieces;
    const line = (p: any) => `${p.serial}: number ${p.edition_number} of ${p.edition_total}, ${p.frozen_at ? "on hold" : STATUS_LABEL[p.status as PieceStatus].toLowerCase()}.`;
    const orderLine = (o: any) => `Order ${String(o.receipt_no).padStart(6, "0")} of ${day(o.created_at)} is ${ORDER_WORD[o.status] ?? o.status}.${o.status === "dispatched" && o.courier ? ` ${o.courier}${o.tracking ? `, tracking ${o.tracking}` : ""}.` : ""}`;

    let answer = "";
    let lines: string[] = [];
    let go: Go[] = [];
    const signIn: Go[] = [{ label: "Sign in", to: "/login" }];
    const needs = (what: string) => { answer = `Sign in and I can look up ${what}.`; go = signIn; };

    switch (topic) {
      case "human": answer = "Of course. Your message to the house is ready below."; break;
      case "order":
        if (!user) needs("your orders");
        else if (!orders.length) { answer = "There are no orders on your account. If you bought as a guest, use the same email for your account and confirm it. Your pieces then arrive on their own."; go = [{ label: "My pieces", panel: "pieces" }]; }
        else { answer = orders.length === 1 ? "Here is your order." : `Here are your last ${Math.min(3, orders.length)} orders.`; lines = orders.slice(0, 3).map(orderLine); go = [{ label: "My orders", panel: "orders" }]; }
        break;
      case "pieces":
        if (!user) needs("your pieces");
        else if (!about.length) { answer = serial ? `${serial} is not registered to you.` : "No pieces are registered to you yet."; go = [{ label: "Add with a code", panel: "piece" }]; }
        else { answer = about.length === 1 ? "This piece is yours." : `You own ${about.length} pieces.`; lines = about.slice(0, 6).map(line); go = [{ label: "My pieces", panel: "pieces" }]; }
        break;
      case "transfer":
        answer = "You can pass a piece on as a sale, a gift or an inheritance. The new owner accepts, then KORE approves, and only then does it move. Your codes for it stop at that moment. You need a confirmed email and phone.";
        go = user ? [{ label: "My pieces", panel: "pieces" }] : signIn; break;
      case "lost":
        answer = "Report it in My pieces and it freezes at once: it cannot change hands, its live code stops, and KORE hears if anyone scans it.";
        go = user ? [{ label: "My pieces", panel: "pieces" }] : signIn; break;
      case "genuine":
        answer = "Scan the piece's QR code, then ask the seller to show their live code. It changes every 30 seconds and only the registered owner has it. A copied label cannot show one.";
        go = [{ label: "Check a piece", to: "/verify" }]; break;
      case "rebuild":
        answer = "Damaged pieces are not replaced. They come back to the atelier and are rebuilt from new under the same number. Send a few photos with your request.";
        go = user ? [{ label: "My pieces", panel: "pieces" }] : signIn; break;
      case "receipt":
        answer = "Receipts are in My orders. Each piece has its own certificate of ownership in My pieces. You can save or print both.";
        go = user ? [{ label: "My orders", panel: "orders" }, { label: "My pieces", panel: "pieces" }] : signIn; break;
      case "care": {
        const cared = about.filter((p: any) => p.care_instructions);
        if (!user) needs("the care notes for your pieces");
        else if (cared.length) { answer = "From your pieces' records:"; lines = cared.slice(0, 4).map((p: any) => `${p.serial}: ${p.care_instructions}`); }
        else answer = "There are no care notes on your pieces yet. Ask the house below.";
        break;
      }
      case "fit":
        answer = fit ? `Your measurements are saved as version ${fit.version}, from ${day(fit.created_at)}. New orders use the latest version.` : "Save your measurements once and every order uses them. Unusual numbers are checked with you before anything is cut.";
        go = user ? [{ label: "Fit Studio", panel: "fit" }] : signIn; break;
      case "card":
        answer = "Your KORE ID card opens your space when you scan it. A new phone asks for your 6-digit PIN once. If you lose the card, replace it in My ID card: the old one stops at once and your KORE ID stays the same.";
        go = user ? [{ label: "My ID card", panel: "card" }] : signIn; break;
      case "member":
        answer = tier ? `Your ${tier[0].toUpperCase()}${tier.slice(1)} membership is active.` : "You do not have a membership right now.";
        if (!user) needs("your membership"); else go = [{ label: "Memberships", to: "/membership" }]; break;
      case "id":
        if (!user) needs("your KORE ID");
        else { answer = `Your KORE ID is ${m!.kore_id}${m!.username ? `, and your username is @${m!.username}` : ""}. It is yours for life.`; go = [{ label: "My ID card", panel: "card" }]; }
        break;
    }

    let from: "records" | "ai" | "none" = topic ? "records" : "none";
    if (!topic) {
      const facts = [
        ...(tier ? [`Membership: ${tier}, active.`] : []), ...pieces.slice(0, 10).map(line), ...orders.slice(0, 5).map(orderLine),
        "Every change of owner needs the new owner to accept and KORE to approve.", "Anyone can check a piece at /verify with the owner's live code.",
      ];
      const said = await askAi(q, facts);
      if (said) { answer = said; from = "ai"; }
      else answer = "I do not have a record that answers that. The house will: your message is ready below.";
    }

    const note = [`Hello KORE. ${q}`, m && `KORE ID ${m.kore_id}`, serial, topic === "order" && orders[0] && `Order ${String(orders[0].receipt_no).padStart(6, "0")}`].filter(Boolean).join("\n");
    return { answer, lines, go, from, handoff: `https://wa.me/${HOUSE}?text=${encodeURIComponent(note)}` };
  });
