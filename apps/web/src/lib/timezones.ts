export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** All IANA zones the browser knows, with the current offset, e.g. "Asia/Kolkata (GMT+5:30)". */
export function timeZoneOptions(): { value: string; label: string }[] {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [browserTimeZone()];
  const now = new Date();
  return zones.map((tz) => {
    const offset = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName")?.value;
    return { value: tz, label: `${tz.replaceAll("_", " ")} (${offset ?? tz})` };
  });
}
