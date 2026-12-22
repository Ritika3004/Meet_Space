import axe from "axe-core";

/**
 * Runs axe-core on rendered markup and returns readable violations.
 * color-contrast is skipped here because jsdom does no layout or CSS; contrast is covered by the
 * token pairs in tokens.css (all WCAG AA) and by the browser-based Playwright + axe run in Phase 6.
 */
export async function axeViolations(root: Element = document.body): Promise<string[]> {
  const res = await axe.run(root, {
    rules: { "color-contrast": { enabled: false } },
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  });
  return res.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}
