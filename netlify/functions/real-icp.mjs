/* /.netlify/functions/real-icp
   Real ICP Personas.

   Unlike the Personas tab (which is AI-derived from call transcripts and so
   is only as real as the calls), this one is built from CONVERTED customers
   whose stories Finexer has published or holds on file. The customer facts
   below are curated by hand and verified against finexer.com/customers or
   the Partner Spotlight form. Nothing here is generated.

   GET -> { icps, stats, generatedAt }
     Each ICP carries its real converted clients, the buyer roles that
     actually search for Open Banking, a ready content angle, and the calls
     in the decoder library that match that ICP with a match score.

   Matching costs ZERO AI calls: it reuses the assignments the Intelligence
   tab already cached in app_state.intel_cache. If that cache is empty the
   ICPs still render, just with no pipeline matches. */

import { json, requireAuth, sb } from "../lib/util.mjs";
import { nameFromFilename } from "./intelligence.mjs";

const CACHE_KEY = "intel_cache";

/* Show a call against an ICP from this score upward. Below it the overlap
   is usually one shared product and nothing else, which is noise. */
const MATCH_FLOOR = 55;

/* ------------------------------------------------------------------ */
/* The real customers. Curated, not generated.                         */
/*                                                                     */
/* evidence:                                                           */
/*   "published"  - a live customer story page on finexer.com          */
/*   "form"       - Partner Spotlight form response on file            */
/*   "profile"    - account profile only, no story collected yet       */
/* Only "published" and "form" clients carry quotes, and those quotes  */
/* are verbatim. A "profile" client has no quote and says so.          */
/* ------------------------------------------------------------------ */

export const ICPS = [
  {
    id: "accounting-erp",
    name: "Accounting, ERP and finance automation platforms",
    short: "Accounting & ERP",
    summary:
      "B2B software that keeps someone else's books, ledgers or supplier payments. They need bank data as a reliable feed, not a consumer-style one-off connection, and they are judged on the quality of the data they pass to their own customers.",
    signals: {
      industries: ["Accounting & ERP", "Payroll & Invoicing"],
      products: ["Data (AIS)", "Enrichment", "Payments (PIS)"],
      keywords: [
        "bank feed", "reconciliation", "reconcile", "bookkeeping", "ledger",
        "accounting", "erp", "supplier payment", "payout", "invoice",
        "categorisation", "categorization", "tax", "month end", "csv import",
      ],
    },
    roles: [
      { title: "Chief Commercial Officer / Commercial lead", searches: "Partner fit, pricing model, whether the provider understands B2B rather than consumer volume" },
      { title: "CTO / Head of Engineering", searches: "API documentation, webhook reliability, sandbox, how long an integration really takes" },
      { title: "Product Manager (integrations)", searches: "Bank coverage, data fields returned, consent and re-consent flow" },
      { title: "Finance Operations lead", searches: "Reconciliation accuracy, settlement timing, what breaks at month end" },
    ],
    clients: [
      {
        name: "Sysynkt",
        sector: "ERP and finance automation",
        uses: "Bank feeds, reconciliation support, supplier payments",
        problem:
          "Most major open banking providers were built for consumer use cases and overlooked business needs. Sysynkt could not find a partner that understood business-focused open banking.",
        sought:
          "A partner who understood business-focused open banking and could integrate with its accounting-system services.",
        whyFinexer:
          "Came through a recommendation in an Open Banking group. Chose Finexer for bespoke business-focused offerings, straightforward integration, FCA-compliant technology and a team willing to adapt rather than treat them as one more account.",
        quotes: [
          { text: "Our business isn't about the volume of consents, it's about delivering high-quality services", who: "Penny Phillips", title: "Chief Commercial Officer, Sysynkt" },
          { text: "We needed a partner who understood the importance of providing business-focused solutions", who: "Penny Phillips", title: "Chief Commercial Officer, Sysynkt" },
          { text: "Finexer's willingness to work closely with us, rather than treating us as just another customer, was truly refreshing", who: "Penny Phillips", title: "Chief Commercial Officer, Sysynkt" },
        ],
        evidence: "published",
        source: "https://finexer.com/customers/partnership-spotlight-sysynkt-and-finexer-open-banking",
      },
      {
        name: "Basetax",
        sector: "Accounting and tax technology",
        uses: "Bank feeds, bookkeeping, tax reporting",
        problem: "",
        sought: "",
        whyFinexer: "",
        quotes: [],
        evidence: "profile",
        source: "",
        note: "No customer story collected yet. Send the Partner Spotlight form to fill in the problem, the solution they wanted and a usable quote.",
      },
      {
        name: "Balance",
        sector: "Accounting software",
        uses: "Bank feeds, transaction categorisation",
        problem: "",
        sought: "",
        whyFinexer: "",
        quotes: [],
        evidence: "profile",
        source: "",
        note: "No customer story collected yet. Send the Partner Spotlight form to fill in the problem, the solution they wanted and a usable quote.",
      },
    ],
    contentAngle: {
      named:
        "Sysynkt, an ERP and finance automation platform, uses Finexer for bank feeds, reconciliation support and supplier payments.",
      anonymised:
        "One of our ERP automation customers told us the problem was not coverage, it was focus: \"Our business isn't about the volume of consents, it's about delivering high-quality services.\" Most providers price and build for consumer volume, which is the wrong shape for a platform serving business clients.",
    },
  },
  {
    id: "lawtech-regtech",
    name: "Lawtech, regtech and compliance verification",
    short: "Lawtech & Regtech",
    summary:
      "Platforms that prove where money came from. Their buyers are law firms and accountancy practices, so the bar is evidential quality and compliance, not convenience. They want pre-built compliant software, not a toolkit.",
    signals: {
      industries: ["Lawtech"],
      products: ["Data (AIS)", "Verification"],
      keywords: [
        "source of funds", "source of wealth", "kyc", "aml", "compliance",
        "identity", "verification", "law firm", "legal", "conveyancing",
        "accountancy", "due diligence", "audit trail", "esignature",
      ],
    },
    roles: [
      { title: "CEO / Founder", searches: "Whether the partner can support growth, commercial viability, long-term fit" },
      { title: "Head of Compliance / MLRO", searches: "FCA authorisation, evidential quality of the data, consent records, retention" },
      { title: "CTO / Technical lead", searches: "Pre-built compliant components versus building it in-house, integration effort" },
      { title: "Product lead", searches: "Client-facing journey, how the bank connection looks to a law firm's own client" },
    ],
    clients: [
      {
        name: "VirtualSignature-ID",
        sector: "Lawtech and regtech",
        uses: "Source of funds verification, financial verification",
        problem:
          "Struggled to integrate compliant open banking software into its existing services while its need for open banking technology kept growing.",
        sought:
          "A partner that met current needs and could anticipate and support growth, with flexibility, a collaborative approach, bespoke services and a commercially viable price.",
        whyFinexer:
          "Ease of collaboration, flexibility, tailored services and a commercially viable price. Pre-built compliant software saved both cost and build time.",
        quotes: [
          { text: "We were looking for a partner that could not only meet our current needs but also anticipate and support our growth", who: "David Kern", title: "CEO, VirtualSignature-ID" },
          { text: "Our clients in the legal and accountancy sectors expect the highest standards of efficiency and security", who: "David Kern", title: "CEO, VirtualSignature-ID" },
          { text: "Finexer delivered exactly what we needed, from compliance-ready software to seamless integration", who: "David Kern", title: "CEO, VirtualSignature-ID" },
        ],
        evidence: "published",
        source: "https://finexer.com/customers/transforming-digital-identity-verification-finexer-and-virtualsignature-id",
      },
    ],
    contentAngle: {
      named:
        "VirtualSignature-ID, a UK Government-accredited eSignature and digital identity provider, uses Finexer for source of funds and financial verification for legal and accountancy firms.",
      anonymised:
        "A regtech customer serving law firms put the buying criterion plainly: \"Our clients in the legal and accountancy sectors expect the highest standards of efficiency and security.\" The blocker was never the idea of open banking, it was finding compliant software they could integrate rather than build.",
    },
  },
  {
    id: "proptech",
    name: "PropTech and lettings platforms",
    short: "PropTech & Lettings",
    summary:
      "Platforms sitting between landlords, agents and tenants. They need income verification to replace document collection, and they need to move rent money. One of the few ICPs that buys Data and Payments together on day one.",
    signals: {
      industries: ["Proptech & Real Estate"],
      products: ["Data (AIS)", "Payments (PIS)"],
      keywords: [
        "affordability", "tenant", "landlord", "letting", "rent", "rental",
        "property", "income verification", "payslip", "bank statement",
        "pay by bank", "referencing", "deposit",
      ],
    },
    roles: [
      { title: "COO / Operations lead", searches: "How much manual checking goes away, turnaround time per application" },
      { title: "CTO / Head of Product", searches: "One integration covering most UK banks, build versus buy on regulatory connectivity" },
      { title: "Product Manager", searches: "Tenant-facing consent journey, drop-off, what the landlord sees" },
      { title: "Finance / Payments lead", searches: "Settlement speed, chargeback exposure, cost per collection against cards" },
    ],
    clients: [
      {
        name: "Rentr",
        sector: "PropTech and lettings",
        uses: "Tenant affordability assessment, rent collection",
        problem:
          "Affordability checks relied on bank statements and other documents, which added manual work. Rentr also did not want to build the regulatory and banking connectivity itself.",
        sought:
          "Real-time banking data for affordability checks, plus a way to collect rent directly from tenants' bank accounts.",
        whyFinexer:
          "Product, price and people. The commercial model and the team's availability from early discussions through implementation. One integration reaching almost all major UK banks.",
        quotes: [
          { text: "Product, price and people made us choose Finexer as our Open Banking partner.", who: "Deepak Chandrababu", title: "Chief Operating Officer, Rentr" },
          { text: "We got a better Commercial model and faster turnaround time.", who: "Deepak Chandrababu", title: "Chief Operating Officer, Rentr" },
          { text: "From early commercial discussions to implementation, the team was always at hand to help and support.", who: "Deepak Chandrababu", title: "Chief Operating Officer, Rentr" },
        ],
        evidence: "published",
        source: "https://finexer.com/customers/finexer-x-rentr-tenant-affordability-checks-rent-collection",
      },
    ],
    contentAngle: {
      named:
        "Rentr, an end-to-end lettings platform, uses Finexer for tenant affordability checks and Pay by Bank rent collection.",
      anonymised:
        "A lettings platform we work with was clear that the decision came down to three things: \"Product, price and people made us choose Finexer as our Open Banking partner.\" They had already decided not to build regulatory connectivity in-house, so the question was who to build on.",
    },
  },
  {
    id: "community-charity",
    name: "Community finance, charity and financial inclusion",
    short: "Community & Charity",
    summary:
      "Organisations serving people the banking system underserves. They assess financial circumstances or move pooled money, often for users who find paperwork a real barrier. Cost sensitivity is high and trust is the product.",
    signals: {
      industries: ["Fintech app", "Lending & Credit", "Other"],
      products: ["Data (AIS)", "Verification", "Payments (PIS)"],
      keywords: [
        "financial inclusion", "charity", "grant", "hardship", "eligibility",
        "savings", "community", "rosca", "underserved", "migrant",
        "account verification", "onboarding friction", "remittance", "benefit",
      ],
    },
    roles: [
      { title: "Co-Founder / CEO", searches: "A provider that understands emerging fintechs and shares the mission, not just a vendor" },
      { title: "Head of Operations / Service delivery", searches: "How fast an assessment or onboarding completes, how much paperwork disappears" },
      { title: "Technical lead", searches: "Secure account connection, FCA compliance, how quickly they can ship" },
      { title: "Finance lead", searches: "Cost per check at charity or early-stage scale, usage-based rather than fixed pricing" },
    ],
    clients: [
      {
        name: "Committee App",
        sector: "Community savings and financial inclusion",
        uses: "Bank account verification, savings contributions",
        problem:
          "A process-heavy KYC journey frustrated users, and the platform had limited agility connecting to traditional financial systems. Both slowed its ability to scale.",
        sought:
          "A partner with open banking expertise whose technology could securely connect to customers' bank accounts, speed up onboarding and payments, and support its financial inclusion goals.",
        whyFinexer:
          "Specialist open banking expertise and an understanding of emerging fintechs, FCA-compliant security, flexibility as Committee grows, and a shared commitment to financial inclusion.",
        quotes: [
          { text: "These issues created friction for our users and slowed our ability to scale.", who: "Hanan Burki", title: "Co-Founder & CEO, Committee" },
          { text: "Our primary customers are migrants, working families, and communities that rely on trust and transparency.", who: "Hanan Burki", title: "Co-Founder & CEO, Committee" },
          { text: "This isn't just a vendor relationship, it's a strategic partnership.", who: "Hanan Burki", title: "Co-Founder & CEO, Committee" },
        ],
        evidence: "published",
        source: "https://finexer.com/customers/building-financial-inclusion-through-open-banking-the-success-story-of-finexer-open-ba-committee-app",
      },
      {
        name: "National Zakat Foundation (NZF)",
        sector: "Charity and non-profit",
        uses: "Financial circumstances verification, grant eligibility assessment",
        problem:
          "Applicants in financial hardship had to supply paper statements and screenshots. Many need help within days, not weeks, and caseworkers could not assess circumstances quickly or consistently.",
        sought:
          "A way for applicants to share bank account information securely as part of a grant application, so caseworkers could review circumstances quickly and accurately, at a cost a charity can carry.",
        whyFinexer:
          "Faster and fairer hardship assessment at charity-viable cost, with a stronger audit trail to show donors that zakat reaches eligible people. Caseworkers keep every decision.",
        quotes: [
          { text: "Finexer has helped us assess hardship applications faster and more fairly, at a cost that works for a charity. That means people in urgent need get support sooner.", who: "Monir Mohammed", title: "National Zakat Foundation" },
          { text: "Technology like Open Banking helps us honour that trust.", who: "Monir Mohammed", title: "National Zakat Foundation" },
        ],
        evidence: "form",
        source: "",
        note: "Partner Spotlight form response on file. Website story drafted 4 Nov and in QA, not published yet. Confirm Monir Mohammed's job title and NZF approval before using publicly.",
        compliance:
          "Finexer provides consented banking data only. Never write that Finexer assesses hardship, verifies eligibility or decides a grant. No pricing comparisons in NZF content.",
      },
    ],
    contentAngle: {
      named:
        "Committee App digitises community savings groups and uses Finexer for account verification and contributions. National Zakat Foundation uses consented banking data so caseworkers can assess hardship applications faster.",
      anonymised:
        "A community finance customer described exactly what a heavy onboarding journey costs: \"These issues created friction for our users and slowed our ability to scale.\" For platforms serving people the banking system underserves, every extra document is a drop-off.",
    },
  },
];

/* ------------------------------------------------------------------ */
/* Matching the decoder library to each real ICP                       */
/* ------------------------------------------------------------------ */

/* Score one cached call against one ICP, 0-100.
     industry  50  the AI already placed this call in an industry
     products  30  shared product interest, pro-rated
     keywords  20  issue themes and the one-liner mentioning the ICP's work
   Exported so the test file can check the weighting stays put. */
export function scoreCall(entry, icp) {
  if (!entry) return 0;
  let score = 0;

  if (icp.signals.industries.includes(entry.industry)) score += 50;

  const prods = Array.isArray(entry.products) ? entry.products : [];
  if (prods.length) {
    const hit = prods.filter((p) => icp.signals.products.includes(p)).length;
    score += Math.round((hit / prods.length) * 30);
  }

  const hay = [
    ...(Array.isArray(entry.themes) ? entry.themes : []),
    entry.does || "",
    entry.persona || "",
    entry.role || "",
  ]
    .join(" ")
    .toLowerCase();
  if (hay.trim()) {
    const hits = icp.signals.keywords.filter((k) => hay.includes(k)).length;
    score += Math.min(20, hits * 7);
  }

  return Math.min(100, score);
}

/* Why this call matched, in a few words, so a writer can sanity-check it. */
function matchReason(entry, icp) {
  const bits = [];
  if (icp.signals.industries.includes(entry.industry)) bits.push(entry.industry);
  const prods = (Array.isArray(entry.products) ? entry.products : []).filter((p) =>
    icp.signals.products.includes(p)
  );
  if (prods.length) bits.push(prods.join(" + "));
  const hay = [...(Array.isArray(entry.themes) ? entry.themes : []), entry.does || ""]
    .join(" ")
    .toLowerCase();
  const kw = icp.signals.keywords.filter((k) => hay.includes(k)).slice(0, 2);
  if (kw.length) bits.push(kw.join(", "));
  return bits.join(" · ");
}

export function buildMatches(rows, byCall) {
  /* Every call is scored against every ICP, then kept only under the ICPs
     it clears the floor for. A platform can honestly belong to two (an ERP
     that also does compliance), so matches are not made exclusive. */
  const out = {};
  for (const icp of ICPS) out[icp.id] = [];

  for (const row of rows) {
    const entry = byCall[row.id];
    if (!entry) continue;
    for (const icp of ICPS) {
      const score = scoreCall(entry, icp);
      if (score < MATCH_FLOOR) continue;
      out[icp.id].push({
        id: row.id,
        name: nameFromFilename(row.filename),
        score,
        industry: entry.industry || "",
        products: Array.isArray(entry.products) ? entry.products : [],
        persona: entry.persona || "",
        does: entry.does || "",
        status: row.deal_status || "",
        why: matchReason(entry, icp),
      });
    }
  }

  for (const id of Object.keys(out)) {
    out[id].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }
  return out;
}

/* ------------------------------------------------------------------ */

export const handler = async (event) => {
  const { error } = await requireAuth(event);
  if (error) return error;

  if (event.httpMethod !== "GET") return json(405, { error: "Method not allowed." });

  const client = sb();

  const { data: rows, error: rowsErr } = await client
    .from("calls")
    .select("id, filename, deal_status, status")
    .eq("status", "done");
  if (rowsErr) return json(500, { error: "Database error: " + rowsErr.message });

  const { data: cacheRow, error: cacheErr } = await client
    .from("app_state")
    .select("value")
    .eq("key", CACHE_KEY)
    .maybeSingle();
  if (cacheErr) return json(500, { error: "Database error: " + cacheErr.message });

  const byCall = (cacheRow && cacheRow.value && cacheRow.value.byCall) || {};
  const classified = (rows || []).filter((r) => byCall[r.id]).length;
  const matches = buildMatches(rows || [], byCall);

  const icps = ICPS.map((icp) => ({
    ...icp,
    matches: matches[icp.id] || [],
  }));

  return json(200, {
    icps,
    stats: {
      clients: ICPS.reduce((n, i) => n + i.clients.length, 0),
      icps: ICPS.length,
      callsTotal: (rows || []).length,
      callsClassified: classified,
      unclassified: (rows || []).length - classified,
      matchFloor: MATCH_FLOOR,
    },
    generatedAt: Date.now(),
  });
};
