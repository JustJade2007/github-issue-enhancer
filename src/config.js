import fs from "fs";

export const DEFAULT_CONFIG = {
  geminiModel: "gemini-3.1-flash-lite",
  temperature: 0.2,
  customInstruction: "",
  postComment: true,
  preserveOriginal: true,
  addBadge: true,
  enhanceTitle: false,
  addLabels: [],
  ignoreAuthors: [],
  ignoreLabels: [],
  autoIssueType: false,
  autoPriority: false,
  autoEffort: false,
  issueTypes: ["Bug", "Feature", "Task"],
  priorityOptions: ["Urgent", "High", "Medium", "Low"],
  effortOptions: ["High", "Medium", "Low"],
  priorityFieldName: "Priority",
  effortFieldName: "Effort"
};

/**
 * Parses a string or boolean into a boolean value.
 * @param {string|boolean|undefined} val
 * @param {boolean} defaultValue
 * @returns {boolean}
 */
export function parseBoolean(val, defaultValue = true) {
  if (val === undefined || val === null || val === "") return defaultValue;
  if (typeof val === "boolean") return val;
  const str = String(val).trim().toLowerCase();
  if (str === "false" || str === "0" || str === "no" || str === "off") return false;
  if (str === "true" || str === "1" || str === "yes" || str === "on") return true;
  return defaultValue;
}

/**
 * Parses a comma-separated string or array into a clean array of strings.
 * @param {string|string[]|undefined} val
 * @returns {string[]}
 */
export function parseList(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  return String(val)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Loads and merges configuration from defaults, optional config file,
 * environment variables, and CLI overrides.
 * @param {object} overrides
 * @returns {typeof DEFAULT_CONFIG}
 */
export function loadConfig(overrides = {}) {
  let fileConfig = {};
  const configPaths = [
    ".github/issue-enhancer.json",
    ".github/issue-enhancer-config.json",
    "issue-enhancer.json"
  ];

  for (const configPath of configPaths) {
    if (fs.existsSync(configPath)) {
      try {
        fileConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
        console.log(`[Config] Loaded settings from ${configPath}`);
        break;
      } catch (err) {
        console.warn(`[Config] Warning: Failed to parse ${configPath}:`, err.message);
      }
    }
  }

  const env = process.env;

  const config = {
    geminiModel:
      overrides.model ||
      env.GEMINI_MODEL ||
      fileConfig.geminiModel ||
      DEFAULT_CONFIG.geminiModel,
    temperature:
      overrides.temperature !== undefined
        ? parseFloat(overrides.temperature)
        : env.TEMPERATURE !== undefined && env.TEMPERATURE !== ""
        ? parseFloat(env.TEMPERATURE)
        : fileConfig.temperature !== undefined
        ? parseFloat(fileConfig.temperature)
        : DEFAULT_CONFIG.temperature,
    customInstruction:
      overrides.customInstruction !== undefined
        ? overrides.customInstruction
        : env.CUSTOM_INSTRUCTION !== undefined
        ? env.CUSTOM_INSTRUCTION
        : fileConfig.customInstruction || DEFAULT_CONFIG.customInstruction,
    postComment:
      overrides.postComment !== undefined
        ? parseBoolean(overrides.postComment, DEFAULT_CONFIG.postComment)
        : env.POST_COMMENT !== undefined
        ? parseBoolean(env.POST_COMMENT, DEFAULT_CONFIG.postComment)
        : fileConfig.postComment !== undefined
        ? parseBoolean(fileConfig.postComment, DEFAULT_CONFIG.postComment)
        : DEFAULT_CONFIG.postComment,
    preserveOriginal:
      overrides.preserveOriginal !== undefined
        ? parseBoolean(overrides.preserveOriginal, DEFAULT_CONFIG.preserveOriginal)
        : env.PRESERVE_ORIGINAL !== undefined
        ? parseBoolean(env.PRESERVE_ORIGINAL, DEFAULT_CONFIG.preserveOriginal)
        : fileConfig.preserveOriginal !== undefined
        ? parseBoolean(fileConfig.preserveOriginal, DEFAULT_CONFIG.preserveOriginal)
        : DEFAULT_CONFIG.preserveOriginal,
    addBadge:
      overrides.addBadge !== undefined
        ? parseBoolean(overrides.addBadge, DEFAULT_CONFIG.addBadge)
        : env.ADD_BADGE !== undefined
        ? parseBoolean(env.ADD_BADGE, DEFAULT_CONFIG.addBadge)
        : fileConfig.addBadge !== undefined
        ? parseBoolean(fileConfig.addBadge, DEFAULT_CONFIG.addBadge)
        : DEFAULT_CONFIG.addBadge,
    enhanceTitle:
      overrides.enhanceTitle !== undefined
        ? parseBoolean(overrides.enhanceTitle, DEFAULT_CONFIG.enhanceTitle)
        : env.ENHANCE_TITLE !== undefined
        ? parseBoolean(env.ENHANCE_TITLE, DEFAULT_CONFIG.enhanceTitle)
        : fileConfig.enhanceTitle !== undefined
        ? parseBoolean(fileConfig.enhanceTitle, DEFAULT_CONFIG.enhanceTitle)
        : DEFAULT_CONFIG.enhanceTitle,
    addLabels:
      overrides.addLabels !== undefined
        ? parseList(overrides.addLabels)
        : env.ADD_LABELS !== undefined
        ? parseList(env.ADD_LABELS)
        : fileConfig.addLabels !== undefined
        ? parseList(fileConfig.addLabels)
        : DEFAULT_CONFIG.addLabels,
    ignoreAuthors:
      overrides.ignoreAuthors !== undefined
        ? parseList(overrides.ignoreAuthors)
        : env.IGNORE_AUTHORS !== undefined
        ? parseList(env.IGNORE_AUTHORS)
        : fileConfig.ignoreAuthors !== undefined
        ? parseList(fileConfig.ignoreAuthors)
        : DEFAULT_CONFIG.ignoreAuthors,
    ignoreLabels:
      overrides.ignoreLabels !== undefined
        ? parseList(overrides.ignoreLabels)
        : env.IGNORE_LABELS !== undefined
        ? parseList(env.IGNORE_LABELS)
        : fileConfig.ignoreLabels !== undefined
        ? parseList(fileConfig.ignoreLabels)
        : DEFAULT_CONFIG.ignoreLabels,
    autoIssueType:
      overrides.autoIssueType !== undefined
        ? parseBoolean(overrides.autoIssueType, DEFAULT_CONFIG.autoIssueType)
        : env.AUTO_ISSUE_TYPE !== undefined
        ? parseBoolean(env.AUTO_ISSUE_TYPE, DEFAULT_CONFIG.autoIssueType)
        : fileConfig.autoIssueType !== undefined
        ? parseBoolean(fileConfig.autoIssueType, DEFAULT_CONFIG.autoIssueType)
        : DEFAULT_CONFIG.autoIssueType,
    autoPriority:
      overrides.autoPriority !== undefined
        ? parseBoolean(overrides.autoPriority, DEFAULT_CONFIG.autoPriority)
        : env.AUTO_PRIORITY !== undefined
        ? parseBoolean(env.AUTO_PRIORITY, DEFAULT_CONFIG.autoPriority)
        : fileConfig.autoPriority !== undefined
        ? parseBoolean(fileConfig.autoPriority, DEFAULT_CONFIG.autoPriority)
        : DEFAULT_CONFIG.autoPriority,
    autoEffort:
      overrides.autoEffort !== undefined
        ? parseBoolean(overrides.autoEffort, DEFAULT_CONFIG.autoEffort)
        : env.AUTO_EFFORT !== undefined
        ? parseBoolean(env.AUTO_EFFORT, DEFAULT_CONFIG.autoEffort)
        : fileConfig.autoEffort !== undefined
        ? parseBoolean(fileConfig.autoEffort, DEFAULT_CONFIG.autoEffort)
        : DEFAULT_CONFIG.autoEffort,
    issueTypes:
      overrides.issueTypes !== undefined
        ? parseList(overrides.issueTypes)
        : env.ISSUE_TYPES !== undefined && env.ISSUE_TYPES !== ""
        ? parseList(env.ISSUE_TYPES)
        : fileConfig.issueTypes !== undefined
        ? parseList(fileConfig.issueTypes)
        : DEFAULT_CONFIG.issueTypes,
    priorityOptions:
      overrides.priorityOptions !== undefined
        ? parseList(overrides.priorityOptions)
        : env.PRIORITY_OPTIONS !== undefined && env.PRIORITY_OPTIONS !== ""
        ? parseList(env.PRIORITY_OPTIONS)
        : fileConfig.priorityOptions !== undefined
        ? parseList(fileConfig.priorityOptions)
        : DEFAULT_CONFIG.priorityOptions,
    effortOptions:
      overrides.effortOptions !== undefined
        ? parseList(overrides.effortOptions)
        : env.EFFORT_OPTIONS !== undefined && env.EFFORT_OPTIONS !== ""
        ? parseList(env.EFFORT_OPTIONS)
        : fileConfig.effortOptions !== undefined
        ? parseList(fileConfig.effortOptions)
        : DEFAULT_CONFIG.effortOptions,
    priorityFieldName:
      overrides.priorityFieldName !== undefined
        ? overrides.priorityFieldName
        : env.PRIORITY_FIELD_NAME !== undefined && env.PRIORITY_FIELD_NAME !== ""
        ? env.PRIORITY_FIELD_NAME
        : fileConfig.priorityFieldName || DEFAULT_CONFIG.priorityFieldName,
    effortFieldName:
      overrides.effortFieldName !== undefined
        ? overrides.effortFieldName
        : env.EFFORT_FIELD_NAME !== undefined && env.EFFORT_FIELD_NAME !== ""
        ? env.EFFORT_FIELD_NAME
        : fileConfig.effortFieldName || DEFAULT_CONFIG.effortFieldName
  };

  // Ensure temperature stays in valid range
  if (isNaN(config.temperature) || config.temperature < 0 || config.temperature > 1) {
    config.temperature = DEFAULT_CONFIG.temperature;
  }

  return config;
}
