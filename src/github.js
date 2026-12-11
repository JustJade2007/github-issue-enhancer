import { Octokit } from "@octokit/rest";

const ENHANCED_MARKER = "<!-- gemini-enhanced -->";

/**
 * Checks if the issue has already been processed by the enhancer.
 * @param {string} body 
 * @returns {boolean}
 */
export function isAlreadyEnhanced(body) {
  if (!body) return false;
  return body.includes(ENHANCED_MARKER);
}

/**
 * Fetches organization-level issue types and issue fields (if available).
 * Gracefully falls back to null on personal accounts or insufficient permissions.
 * @param {string} token - GitHub Token
 * @param {string} repository - "owner/repo" string
 * @returns {Promise<{ issueTypes: string[] | null, issueFields: Array<{ id: number|string, name: string, dataType: string, options: string[] }> | null }>}
 */
export async function fetchOrgIssueMetadata(token, repository) {
  if (!token || !repository || !repository.includes("/")) {
    return { issueTypes: null, issueFields: null };
  }

  const [org] = repository.split("/");
  const octokit = new Octokit({ auth: token });

  let issueTypes = null;
  let issueFields = null;

  try {
    const { data } = await octokit.request("GET /orgs/{org}/issue-types", { org });
    if (Array.isArray(data)) {
      const enabledTypes = data
        .filter((item) => item && item.is_enabled !== false && item.name)
        .map((item) => item.name.trim());
      if (enabledTypes.length > 0) {
        issueTypes = enabledTypes;
        console.log(`[GitHub] Discovered org issue types for ${org}: ${issueTypes.join(", ")}`);
      }
    }
  } catch (err) {
    console.log(`[GitHub] Could not fetch org issue types for ${org} (${err.status || err.message}); using configured defaults.`);
  }

  try {
    const { data } = await octokit.request("GET /orgs/{org}/issue-fields", { org });
    if (Array.isArray(data)) {
      issueFields = data
        .filter((field) => field && field.id && field.name)
        .map((field) => ({
          id: field.id,
          name: field.name.trim(),
          dataType: field.data_type || "single_select",
          options: Array.isArray(field.options)
            ? field.options.map((opt) => (typeof opt === "string" ? opt : opt?.name)).filter(Boolean)
            : []
        }));
      if (issueFields.length > 0) {
        console.log(`[GitHub] Discovered ${issueFields.length} org issue field(s) for ${org}.`);
      }
    }
  } catch (err) {
    console.log(`[GitHub] Could not fetch org issue fields for ${org} (${err.status || err.message}); field updates may be skipped.`);
  }

  return { issueTypes, issueFields };
}

/**
 * Updates a GitHub issue with the enhanced markdown body, applies optional title changes,
 * adds labels, and creates a summary comment based on workflow settings.
 * @param {object} params
 * @param {string} params.token - GitHub Token
 * @param {string} params.repository - "owner/repo" string
 * @param {number|string} params.issueNumber - GitHub issue number
 * @param {string} params.originalTitle - Original issue title
 * @param {string} [params.enhancedTitle] - Optional reworded issue title
 * @param {string} params.originalBody - Original issue body
 * @param {string} params.enhancedBody - Gemini-enhanced markdown
 * @param {string} [params.issueType] - Classified issue type
 * @param {string} [params.priority] - Classified priority
 * @param {string} [params.effort] - Classified effort
 * @param {string} params.modelUsed - Model name used
 * @param {object} [params.options] - Configurable workflow settings
 * @param {boolean} [params.options.postComment=true] - Whether to post summary comment
 * @param {boolean} [params.options.preserveOriginal=true] - Whether to include collapsible original text
 * @param {boolean} [params.options.addBadge=true] - Whether to prepend [!NOTE] header badge
 * @param {string[]} [params.options.addLabels=[]] - Labels to add to the issue
 * @param {boolean} [params.options.autoIssueType=false] - Whether to set issue type
 * @param {boolean} [params.options.autoPriority=false] - Whether to set priority field
 * @param {boolean} [params.options.autoEffort=false] - Whether to set effort field
 * @param {string} [params.options.priorityFieldName="Priority"] - Name of the Priority field
 * @param {string} [params.options.effortFieldName="Effort"] - Name of the Effort field
 * @param {Array} [params.options.orgIssueFields=null] - Discovered org issue fields
 */
export async function updateGitHubIssue({
  token,
  repository,
  issueNumber,
  originalTitle,
  enhancedTitle,
  originalBody,
  enhancedBody,
  issueType = null,
  priority = null,
  effort = null,
  modelUsed,
  options = {}
}) {
  if (!token) {
    throw new Error("GITHUB_TOKEN is required to update GitHub issues.");
  }
  if (!repository || !repository.includes("/")) {
    throw new Error(`Invalid repository format: "${repository}". Expected "owner/repo".`);
  }

  const [owner, repo] = repository.split("/");
  const num = parseInt(issueNumber, 10);
  if (isNaN(num)) {
    throw new Error(`Invalid issue number: ${issueNumber}`);
  }

  const {
    postComment = true,
    preserveOriginal = true,
    addBadge = true,
    addLabels = [],
    autoIssueType = false,
    autoPriority = false,
    autoEffort = false,
    priorityFieldName = "Priority",
    effortFieldName = "Effort",
    orgIssueFields = null
  } = options;

  const octokit = new Octokit({ auth: token });

  // Construct new body respecting user settings
  const bodyParts = [ENHANCED_MARKER];

  if (addBadge) {
    bodyParts.push(
      "> [!NOTE]",
      "> **Issue Formatted with Gemini Flash Lite**",
      "> This issue description was automatically reworded and structured for technical clarity without adding any new content or assumptions. Original raw submission is preserved below.",
      ""
    );
  }

  bodyParts.push(enhancedBody);

  if (preserveOriginal) {
    bodyParts.push(
      "",
      "---",
      "<details>",
      "<summary>🔍 <b>Original Submission</b> (Click to expand)</summary>",
      "",
      originalBody ? originalBody : "*(Original body was empty)*",
      "",
      "</details>"
    );
  }

  const updatedIssueBody = bodyParts.join("\n");

  const updatePayload = {
    owner,
    repo,
    issue_number: num,
    body: updatedIssueBody
  };

  const hasTitleUpdate = Boolean(enhancedTitle && enhancedTitle !== originalTitle);
  if (hasTitleUpdate) {
    updatePayload.title = enhancedTitle;
  }

  console.log(`[GitHub] Updating issue #${num} in ${owner}/${repo}...`);
  await octokit.rest.issues.update(updatePayload);
  console.log(`[GitHub] Successfully updated issue #${num} description.`);

  // Apply optional labels if configured
  if (Array.isArray(addLabels) && addLabels.length > 0) {
    try {
      console.log(`[GitHub] Adding configured label(s) to issue #${num}: ${addLabels.join(", ")}`);
      await octokit.rest.issues.addLabels({
        owner,
        repo,
        issue_number: num,
        labels: addLabels
      });
      console.log(`[GitHub] Successfully added labels to issue #${num}.`);
    } catch (lblErr) {
      console.warn(`[GitHub] Warning: Failed to apply labels to issue #${num}:`, lblErr.message);
    }
  }

  let appliedIssueType = null;
  let appliedPriority = null;
  let appliedEffort = null;

  // Apply Issue Type if enabled and classified
  if (autoIssueType && issueType) {
    try {
      console.log(`[GitHub] Setting issue type on #${num} to "${issueType}"...`);
      await octokit.request("PATCH /repos/{owner}/{repo}/issues/{issue_number}", {
        owner,
        repo,
        issue_number: num,
        type: issueType
      });
      appliedIssueType = issueType;
      console.log(`[GitHub] Successfully set issue type on #${num} to "${issueType}".`);
    } catch (typeErr) {
      console.warn(`[GitHub] Warning: Failed to set issue type "${issueType}" on #${num}:`, typeErr.message);
    }
  }

  // Apply Issue Fields (Priority / Effort) if enabled and classified
  const shouldSetPriority = Boolean(autoPriority && priority);
  const shouldSetEffort = Boolean(autoEffort && effort);

  if (shouldSetPriority || shouldSetEffort) {
    try {
      const fieldsList = Array.isArray(orgIssueFields) ? orgIssueFields : [];
      const findField = (targetName) =>
        fieldsList.find((f) => f.name.toLowerCase() === String(targetName).trim().toLowerCase());

      const issueFieldValues = [];
      let pendingPriority = null;
      let pendingEffort = null;

      if (shouldSetPriority) {
        const priorityField = findField(priorityFieldName);
        if (priorityField) {
          issueFieldValues.push({ field_id: priorityField.id, value: priority });
          pendingPriority = priority;
        } else {
          console.warn(`[GitHub] Warning: Could not find org issue field named "${priorityFieldName}" for priority.`);
        }
      }

      if (shouldSetEffort) {
        const effortField = findField(effortFieldName);
        if (effortField) {
          issueFieldValues.push({ field_id: effortField.id, value: effort });
          pendingEffort = effort;
        } else {
          console.warn(`[GitHub] Warning: Could not find org issue field named "${effortFieldName}" for effort.`);
        }
      }

      if (issueFieldValues.length > 0) {
        console.log(`[GitHub] Updating issue field values on #${num}...`);
        await octokit.request("POST /repos/{owner}/{repo}/issues/{issue_number}/issue-field-values", {
          owner,
          repo,
          issue_number: num,
          issue_field_values: issueFieldValues
        });
        appliedPriority = pendingPriority;
        appliedEffort = pendingEffort;
        console.log(`[GitHub] Successfully updated issue field values on #${num}.`);
      }
    } catch (fieldErr) {
      console.warn(`[GitHub] Warning: Failed to update issue field values on #${num}:`, fieldErr.message);
    }
  }

  // Post summary comment if enabled in settings
  if (postComment) {
    const commentLines = [
      "> [!NOTE]",
      "> ### 🤖 Issue Formatted with Gemini Flash Lite",
      "> This issue description was automatically reworded and structured for clarity and readability without adding any new content or assumptions.",
      "",
      `- **Model Used:** \`${modelUsed}\``,
      "- **Changes:** Reworded and organized into standard GitHub issue format."
    ];

    if (hasTitleUpdate) {
      commentLines.push(`- **Title Clarified:** "${originalTitle}" → "${enhancedTitle}"`);
    }

    if (appliedIssueType) {
      commentLines.push(`- **Issue Type:** \`${appliedIssueType}\``);
    }

    if (appliedPriority) {
      commentLines.push(`- **Priority:** \`${appliedPriority}\``);
    }

    if (appliedEffort) {
      commentLines.push(`- **Effort:** \`${appliedEffort}\``);
    }

    if (preserveOriginal) {
      commentLines.push("- **Original Content:** Preserved and accessible via the collapsible dropdown in the description above.");
    }

    const commentContent = commentLines.join("\n");

    console.log(`[GitHub] Posting summary comment to issue #${num}...`);
    await octokit.rest.issues.createComment({
      owner,
      repo,
      issue_number: num,
      body: commentContent
    });
    console.log(`[GitHub] Successfully posted comment to issue #${num}.`);
  } else {
    console.log(`[GitHub] Skipping summary comment on issue #${num} (post-comment is disabled).`);
  }
}

