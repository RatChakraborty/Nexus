import { profile } from "@/lib/content/registry";

/**
 * The site's own text is written by Ratul in the first person ("My project", "I came up with…").
 * NEXUS is a separate character that speaks about Ratul, so text it quotes is turned into the third person.
 */
const name = profile.shortName;
const RULES: [RegExp, string][] = [
  [/\bI'm\b/g, `${name} is`],
  [/\bI've\b/g, `${name} has`],
  [/\bI'd\b/g, `${name} would`],
  [/\bI\b/g, name],
  [/\bMy\b/g, `${name}'s`],
  [/\bmy\b/g, `${name}'s`],
  [/\bme\b/g, name],
  [/\bmyself\b/g, name],
  [/\bWe\b/g, "They"],
  [/\bwe\b/g, "they"],
  [/\bOur\b/g, "Their"],
  [/\bour\b/g, "their"],
  [/\bus\b/g, "them"],
];

export function aboutOwner(text: string): string {
  return RULES.reduce((s, [re, to]) => s.replace(re, to), text);
}
