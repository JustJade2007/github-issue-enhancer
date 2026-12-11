import { GoogleGenAI } from "@google/genai";

const SYSTEM_INSTRUCTION = `You are an expert GitHub issue formatter and technical rewording assistant.
Your task is to take an issue title and description and reword/expand it into a clean, professional, and well-structured GitHub issue format WITHOUT ADDING NEW CONTENT, ASSUMPTIONS, OR FABRICATIONS.

STRICT CONSTRAINTS:
1. STRICTLY NO NEW CONTENT: Do NOT hallucinate, invent, or assume any new facts, symptoms, reproduction steps, technical solutions, error logs, environment details, or requirements that the user did not explicitly state or provide.
2. DO NOT GUESS SOLUTIONS: If the author only describes a bug or an idea, do not invent code fixes or technical architectures unless the author explicitly proposed them.
3. REWORD FOR CLARITY: Turn informal, rushed, shorthand, or fragmented sentences into articulate, grammatical, and professional technical English.
4. EXPAND STRUCTURALLY: Reorganize messy, brief, or unstructured thoughts into clean markdown sections (e.g., Summary / Overview, Details, Observed Context / Notes) without adding unmentioned information.
5. PRESERVE ORIGINAL ARTIFACTS: Preserve all code snippets, terminal commands, stack traces, URLs, file paths, versions, and usernames VERBATIM in appropriate markdown code blocks.
6. OUTPUT ONLY MARKDOWN: Return strictly the formatted markdown text for the issue description. Do not wrap in conversational chit-chat, meta explanations, or greetings.`;

const DEFAULT_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview"
].filter(Boolean);

/**
 * Matches a candidate string case-insensitively against a list of allowed values,
 * returning the canonical casing from the allowed list or null if no match.
 * @param {string|null|undefined} candidate
 * @param {string[]} allowedValues
 * @returns {string|null}
 */
function matchAllowedOption(candidate, allowedValues) {
  if (!candidate || !Array.isArray(allowedValues) || allowedValues.length === 0) {
    return null;
  }
  const normalized = String(candidate).trim().toLowerCase();
  if (!normalized) return null;
  const match = allowedValues.find((val) => val.trim().toLowerCase() === normalized);
  return match ? match.trim() : null;
}

/**
 * Parses a structured Gemini response containing optional header fields before BODY:.
 * @param {string} rawText
 * @param {object} config
 * @returns {{ enhancedTitle: string|null, enhancedBody: string, issueType: string|null, priority: string|null, effort: string|null }}
 */
export function parseEnhancedResponse(rawText, config = {}) {
  const {
    enhanceTitle = false,
    autoIssueType = false,
    autoPriority = false,
    autoEffort = false,
    issueTypes = [],
    priorityOptions = [],
    effortOptions = []
  } = config;

  const bodyMatch = rawText.match(/(?:^|\r?\n)BODY:\s*\r?\n?([\s\S]+)$/i);
  if (!bodyMatch) {
    return {
      enhancedTitle: null,
      enhancedBody: rawText.trim(),
      issueType: null,
      priority: null,
      effort: null
    };
  }

  const headerSection = rawText.slice(0, bodyMatch.index);
  const enhancedBody = bodyMatch[1].trim();

  const extractField = (label) => {
    const regex = new RegExp(`^${label}:\\s*(.+)$`, "im");
    const m = headerSection.match(regex);
    return m ? m[1].trim() : null;
  };

  return {
    enhancedTitle: enhanceTitle ? extractField("TITLE") : null,
    enhancedBody,
    issueType: autoIssueType ? matchAllowedOption(extractField("ISSUE_TYPE"), issueTypes) : null,
    priority: autoPriority ? matchAllowedOption(extractField("PRIORITY"), priorityOptions) : null,
    effort: autoEffort ? matchAllowedOption(extractField("EFFORT"), effortOptions) : null
  };
}

/**
 * Rewords and formats an issue using Gemini Flash Lite without adding new content.
 * @param {string} title - The issue title
 * @param {string} body - The raw issue body
 * @param {object} [options={}] - Configurable options
 * @param {string} [options.model] - Gemini model override
 * @param {number} [options.temperature] - Temperature (0.0 - 1.0)
 * @param {string} [options.customInstruction] - Custom guidelines
 * @param {boolean} [options.enhanceTitle] - Whether to reword title
 * @param {boolean} [options.autoIssueType] - Whether to classify issue type
 * @param {boolean} [options.autoPriority] - Whether to classify priority
 * @param {boolean} [options.autoEffort] - Whether to classify effort
 * @param {string[]} [options.issueTypes] - Allowed issue types
 * @param {string[]} [options.priorityOptions] - Allowed priority options
 * @param {string[]} [options.effortOptions] - Allowed effort options
 * @returns {Promise<{ enhancedTitle: string|null, enhancedBody: string, issueType: string|null, priority: string|null, effort: string|null, modelUsed: string }>}
 */
export async function enhanceIssue(title, body, options = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is missing.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const customInstruction = options.customInstruction || "";
  const temperature =
    typeof options.temperature === "number" && !isNaN(options.temperature)
      ? options.temperature
      : 0.2;
  const enhanceTitle = Boolean(options.enhanceTitle);
  const autoIssueType = Boolean(options.autoIssueType);
  const autoPriority = Boolean(options.autoPriority);
  const autoEffort = Boolean(options.autoEffort);
  const issueTypes = Array.isArray(options.issueTypes) ? options.issueTypes : [];
  const priorityOptions = Array.isArray(options.priorityOptions) ? options.priorityOptions : [];
  const effortOptions = Array.isArray(options.effortOptions) ? options.effortOptions : [];

  const needsHeaderBlock = enhanceTitle || autoIssueType || autoPriority || autoEffort;

  let systemInstruction = SYSTEM_INSTRUCTION;
  if (customInstruction.trim()) {
    systemInstruction += `\n\nADDITIONAL USER GUIDELINES:\n${customInstruction.trim()}`;
  }

  let prompt = "";
  if (needsHeaderBlock) {
    const formatLines = [];
    if (enhanceTitle) {
      formatLines.push("TITLE: <rewritten clear, concise, and professional issue title>");
    }
    if (autoIssueType && issueTypes.length > 0) {
      formatLines.push(`ISSUE_TYPE: <exact value from: ${issueTypes.join(", ")}>`);
    }
    if (autoPriority && priorityOptions.length > 0) {
      formatLines.push(`PRIORITY: <exact value from: ${priorityOptions.join(", ")}>`);
    }
    if (autoEffort && effortOptions.length > 0) {
      formatLines.push(`EFFORT: <exact value from: ${effortOptions.join(", ")}>`);
    }
    formatLines.push("BODY:", "<rewritten markdown issue description>");

    const tasks = [];
    if (enhanceTitle) tasks.push("clarify the title");
    if (autoIssueType || autoPriority || autoEffort) {
      tasks.push(
        "classify the requested metadata fields (issue type, priority, effort) strictly based on the provided issue title and description using ONLY the exact allowed values"
      );
    }

    prompt = `Please reword and format the following GitHub issue for clarity, readability, and structure${
      tasks.length > 0 ? `, and ${tasks.join(" and ")}` : ""
    }. Do not add any new facts, assumptions, reproduction steps, or content to the issue body that was not in the original issue.

Return your response strictly in the following format:
${formatLines.join("\n")}

Issue Title: ${title || "(No title provided)"}

Issue Content:
${body || "(No description provided)"}`;
  } else {
    prompt = `Please reword and format the following GitHub issue for clarity, readability, and structure. Do not add any new facts, assumptions, reproduction steps, or content that was not in the original issue.\n\nIssue Title: ${title || "(No title provided)"}\n\nIssue Content:\n${body || "(No description provided)"}`;
  }

  // Deduplicate model candidates
  const candidateModels = Array.from(
    new Set([options.model, ...DEFAULT_MODELS].filter(Boolean))
  );
  let lastError = null;

  for (const model of candidateModels) {
    try {
      console.log(`[Gemini] Attempting generation with model: ${model} (temperature: ${temperature})`);
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          temperature
        }
      });

      if (response && response.text) {
        const rawText = response.text.trim();
        console.log(`[Gemini] Successfully formatted issue using model: ${model}`);

        if (needsHeaderBlock) {
          const parsed = parseEnhancedResponse(rawText, {
            enhanceTitle,
            autoIssueType,
            autoPriority,
            autoEffort,
            issueTypes,
            priorityOptions,
            effortOptions
          });
          return {
            ...parsed,
            modelUsed: model
          };
        }

        return {
          enhancedTitle: null,
          enhancedBody: rawText,
          issueType: null,
          priority: null,
          effort: null,
          modelUsed: model
        };
      }
    } catch (err) {
      console.warn(`[Gemini] Model ${model} failed: ${err.message}`);
      lastError = err;
      // Continue to next fallback model
    }
  }

  throw new Error(`All Gemini models failed. Last error: ${lastError?.message || "Unknown error"}`);
}

