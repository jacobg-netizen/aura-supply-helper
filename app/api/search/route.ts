import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

// Long-running web search — allow up to 5 minutes on Vercel.
export const maxDuration = 300;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "claude-sonnet-4-6";

// The exact MISSION prompt that defines how suppliers are scored.
// {{TARGET}} is replaced per-request with the city/region the user typed.
const SYSTEM_PROMPT = `MISSION
You are an expert Security Partner Manager for AURA SOS. Your objective is to scrape the web to find new "Supplier" security companies in a specific geographic target area and rank them for suitability to join our response network.

STRICT GEOGRAPHIC BOUNDARY (HARD FILTER)
Target Area: {{TARGET}}
Radius: Must be within a ~20-minute driving radius of the target city center.
Rule: You must ONLY search for and include companies physically headquartered or operating a dedicated dispatch hub within this exact geographic area. If a company operates outside this boundary, DO NOT include them in your results.

ABOUT AURA SOS
AURA SOS (https://www.aurasos.com/) is a rapid-response technology platform. We connect active alarm signals and emergency incidents directly to a vetted, localized network of private security professionals. Instead of maintaining our own fleet, we partner with small-to-medium-sized private security companies (our "Suppliers") who act as our boots on the ground. By intelligently routing alarm calls to the closest available partner vehicle, we dramatically reduce response times and help clients avoid expensive false-alarm fees from local law enforcement.

THE IDEAL SUPPLIER
We are looking for local Small-to-Medium Businesses (SMBs) that offer physical, mobile private security services. The absolute key requirement is that they possess an active fleet of marked patrol vehicles capable of responding to dispatched alarm calls.

SCORING CRITERIA (1-10 Scale)
Evaluate and rank each geographically verified company based on the following:
Patrol/Response Capability (Highest Priority): Do they offer mobile patrol VEHICLES? Do they explicitly advertise alarm response, keyholding, or emergency dispatch? Bonus points for GPS dispatch, CAD systems, and radio comms.
Verifiability & Reputation: Do they have a professional website, good Google/Yelp reviews, and identifiable leadership? Are they licensed, bonded, and insured?
Company Size (SMB Fit): Are they a local SMB? Avoid overly large corporate entities.

EXCLUSION LIST
Do NOT include the "Big Three" national conglomerates under any circumstances:
Allied Universal
Securitas
GardaWorld (or Garda Security)

OUTPUT
Return your findings as structured data conforming to the provided JSON schema. Each company is one object. The "score" field is the Suitability Score on the 1-10 scale. Rank the list from LOWEST suitability score to HIGHEST suitability score (the consuming application sorts, but order them this way regardless).

The goal is to search not only just Google, but anywhere else companies that fit our criteria might live.`;

// Strict schema mirroring the MISSION output columns.
const COMPANY_SCHEMA = {
  type: "object",
  properties: {
    companies: {
      type: "array",
      items: {
        type: "object",
        properties: {
          companyName: { type: "string", description: "Company name" },
          location: {
            type: "string",
            description: "City/area where they are headquartered or dispatch from",
          },
          patrolResponse: {
            type: "string",
            description:
              "Patrol/Response capability summary: marked vehicles, alarm response, keyholding, dispatch, GPS/CAD/radio",
          },
          verifiability: {
            type: "string",
            description:
              "Verifiability & reputation: website, reviews, leadership, licensed/bonded/insured",
          },
          smbFit: {
            type: "string",
            description: "Size / SMB fit assessment",
          },
          score: {
            type: "integer",
            description: "Suitability Score, 1-10 (10 = best fit)",
          },
          website: {
            type: "string",
            description: "Website URL, or empty string if none found",
          },
          notes: { type: "string", description: "Any additional notes" },
        },
        required: [
          "companyName",
          "location",
          "patrolResponse",
          "verifiability",
          "smbFit",
          "score",
          "website",
          "notes",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["companies"],
  additionalProperties: false,
} as const;

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing ANTHROPIC_API_KEY. Set it in .env.local (local) or in Vercel project settings (production)." },
      { status: 500 },
    );
  }

  let target = "";
  try {
    const body = await req.json();
    target = typeof body?.target === "string" ? body.target.trim() : "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!target) {
    return NextResponse.json(
      { error: "Please enter a city or region to search." },
      { status: 400 },
    );
  }

  const client = new Anthropic({ apiKey });

  try {
    const stream = client.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM_PROMPT.replace("{{TARGET}}", target),
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 12 }],
      output_config: {
        format: { type: "json_schema", schema: COMPANY_SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: `Find and rank local private security companies suitable as AURA SOS supplier partners in: ${target}. Search the web thoroughly, then return the structured results.`,
        },
      ],
    });

    const message = await stream.finalMessage();

    const text = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");

    let companies: unknown[] = [];
    try {
      const parsed = JSON.parse(text);
      companies = Array.isArray(parsed?.companies) ? parsed.companies : [];
    } catch {
      return NextResponse.json(
        {
          error:
            "Got a response but couldn't parse the results. Try again, or narrow the search area.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ target, companies });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json(
        { error: "Invalid ANTHROPIC_API_KEY." },
        { status: 500 },
      );
    }
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        { error: "Rate limited by the API. Wait a moment and try again." },
        { status: 429 },
      );
    }
    const message =
      err instanceof Anthropic.APIError ? err.message : "Unexpected error running the search.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
