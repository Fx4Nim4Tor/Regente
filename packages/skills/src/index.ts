/**
 * @regente/skills — a skill `regente` e o plugin do Claude Code que a carrega.
 */
export {
  MASTER_SKILL,
  PLUGIN_MANIFEST,
  REGENTE_SYSTEM_PROMPT,
  SKILL_BODY,
  SKILL_CORE,
  SKILL_DESCRIPTION,
  SKILL_NAME,
  craftConnectedNotice,
  linkModeNotice,
  manualText,
  skillMarkdown,
  writeClaudePlugin,
} from './regente-skill.ts';
export { ANDROID_SKILL_DESCRIPTION, ANDROID_SKILL_NAME, androidConnectedNotice, androidGuide, androidProfile } from './android-guide.ts';
export { CATALOG, CATEGORY_LABELS, RESERVED_SKILL_NAMES, validSkillName, type CatalogSkill, type SkillCategory } from './catalog.ts';
export { BROWSER_SKILL_DESCRIPTION, BROWSER_SKILL_NAME, browserConnectedNotice, browserGuide } from './browser-guide.ts';
