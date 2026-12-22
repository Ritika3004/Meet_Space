export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/**
 * All IANA zones the browser knows, with the current offset, e.g. "Asia/Kolkata (GMT+5:30)".
 * `include` is always added: browsers list some zones under older names (Chrome says "Asia/Calcutta"),
 * so a saved "Asia/Kolkata" would otherwise have no matching option and the menu would show the wrong zone.
 */
export function timeZoneOptions(...include: (string | undefined)[]): { value: string; label: string }[] {
  const listed = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  const zones = [...new Set([...listed, browserTimeZone(), ...include.filter((z): z is string => Boolean(z))])].sort();
  const now = new Date();
  return zones.map((tz) => {
    const offset = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName")?.value;
    return { value: tz, label: `${tz.replaceAll("_", " ")} (${offset ?? tz})` };
  });
}
