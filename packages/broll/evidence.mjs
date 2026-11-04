// Evidence card: requires a source record and validates its fields (required strings, an https-shaped link, a
// YYYY-MM-DD date). It does not fetch the source or verify that it supports the claim; a person checks that.
// The on-screen source line is Telugu; the full citation
// (publisher, title, https link, date checked, the supporting text) stays in the picks file for the description.
// "decide" (owner, 30 Oct 2026): both sides shown with their sources; the stamp says "you decide" instead of a verdict.
export const VERDICTS = ["true", "partly", "none", "decide"];
export const evidenceProblems = (m) => {
  if (m.template !== "evidence") return [];
  const p = m.params ?? {}, e = m.evidence ?? {}, out = [];
  if (!VERDICTS.includes(p.verdict)) out.push(`verdict must be one of ${VERDICTS.join("/")}`);
  if (!p.claim?.text) out.push("claim text (as spoken) is required");
  if (!p.source) out.push("on-screen source line is required");
  if (p.verdict !== "none" && !(p.bars?.length)) out.push("evidence bars are required unless the verdict is 'none'");
  for (const k of ["publisher", "title", "supports"]) if (!(typeof e[k] === "string" && e[k].trim())) out.push(`evidence.${k} is required`);
  if (!/^https:\/\/\S+$/.test(e.url ?? "")) out.push("evidence.url must be an https link");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.accessed ?? "")) out.push("evidence.accessed must be the date checked (YYYY-MM-DD)");
  return out.map((x) => `${m.id}: ${x}`);
};
