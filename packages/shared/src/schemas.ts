import { z } from "zod";
import { bookingWindowError, isValidTimeZone, MAX_RANGE_DAYS, MAX_REPEAT_WEEKS } from "./time";

export const EQUIPMENT = ["video", "whiteboard", "projector"] as const;
export const ROLES = ["employee", "admin"] as const;

export const equipmentSchema = z.enum(EQUIPMENT);
export const roleSchema = z.enum(ROLES);
export const timeZoneSchema = z.string().max(64).refine(isValidTimeZone, { error: "Unknown time zone." });
/** ISO 8601 date-time with an explicit offset, parsed to a Date. */
export const isoDateTime = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

const email = z.string().trim().toLowerCase().pipe(z.email({ error: "Enter a valid email address." })).pipe(z.string().max(254));

export const registerSchema = z.object({
  name: z.string().trim().min(2, { error: "Name must be at least 2 characters." }).max(60),
  email,
  // 72 is bcrypt's input limit.
  password: z.string().min(8, { error: "Password must be at least 8 characters." }).max(72),
  timeZone: timeZoneSchema,
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(72) });

export const updateProfileSchema = z
  .object({ name: registerSchema.shape.name.optional(), timeZone: timeZoneSchema.optional() })
  .refine((v) => v.name !== undefined || v.timeZone !== undefined, { error: "Nothing to update." });

export const roomInputSchema = z.object({
  name: z.string().trim().min(2).max(40),
  floor: z.number().int().min(-5).max(200),
  capacity: z.number().int().min(1).max(200),
  equipment: z.array(equipmentSchema).max(EQUIPMENT.length).transform((a) => [...new Set(a)].sort()),
  blocked: z.boolean().default(false),
});
export const roomUpdateSchema = roomInputSchema.partial().refine((v) => Object.keys(v).length > 0, { error: "Nothing to update." });

const windowCheck = (v: { from?: Date; to?: Date }, ctx: z.RefinementCtx, maxDays = MAX_RANGE_DAYS) => {
  if ((v.from === undefined) !== (v.to === undefined)) {
    ctx.addIssue({ code: "custom", message: "Give both 'from' and 'to', or neither.", path: ["to"] });
  } else if (v.from && v.to) {
    if (v.to <= v.from) ctx.addIssue({ code: "custom", message: "'to' must be after 'from'.", path: ["to"] });
    else if (v.to.getTime() - v.from.getTime() > maxDays * 86_400_000)
      ctx.addIssue({ code: "custom", message: `Range can be at most ${maxDays} days.`, path: ["to"] });
  }
};

export const roomQuerySchema = z
  .object({
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
    capacity: z.coerce.number().int().min(1).max(200).optional(),
    floor: z.coerce.number().int().min(-5).max(200).optional(),
    equipment: z
      .string()
      .optional()
      .transform((s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : undefined))
      .pipe(z.array(equipmentSchema).optional()),
  })
  .superRefine((v, ctx) => windowCheck(v, ctx, 1));

export const rangeQuerySchema = z
  .object({ from: isoDateTime, to: isoDateTime, roomId: z.uuid().optional() })
  .superRefine((v, ctx) => windowCheck(v, ctx));

const bookingWindow = <T extends { start?: Date; end?: Date }>(v: T, ctx: z.RefinementCtx) => {
  if (v.start && v.end) {
    const err = bookingWindowError(v.start, v.end);
    if (err) ctx.addIssue({ code: "custom", message: err, path: ["end"] });
  }
};

/** The fields a person types in the booking form. Reused by the web form and by the API schemas below. */
export const bookingDetailsSchema = z.object({
  title: z.string().trim().min(1, { error: "Add a title." }).max(100),
  description: z.string().trim().max(500).optional(),
  attendees: z.number({ error: "Enter the number of people." }).int().min(1, { error: "At least 1 person." }).max(200),
});

export const bookingCreateSchema = bookingDetailsSchema
  .extend({
    roomId: z.uuid(),
    start: isoDateTime,
    end: isoDateTime,
    repeatWeeks: z.number().int().min(0).max(MAX_REPEAT_WEEKS).default(0),
  })
  .superRefine(bookingWindow);

export const bookingUpdateSchema = z
  .object({
    roomId: z.uuid().optional(),
    title: bookingDetailsSchema.shape.title.optional(),
    description: z.string().trim().max(500).nullable().optional(),
    attendees: z.number().int().min(1).max(200).optional(),
    start: isoDateTime.optional(),
    end: isoDateTime.optional(),
  })
  .superRefine((v, ctx) => {
    if ((v.start === undefined) !== (v.end === undefined))
      ctx.addIssue({ code: "custom", message: "Give both 'start' and 'end' to reschedule.", path: ["end"] });
    if (Object.values(v).every((x) => x === undefined)) ctx.addIssue({ code: "custom", message: "Nothing to update." });
    bookingWindow(v, ctx);
  });

export const myBookingsQuerySchema = z.object({ scope: z.enum(["upcoming", "past"]).default("upcoming") });

export type Equipment = z.infer<typeof equipmentSchema>;
export type Role = z.infer<typeof roleSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type RoomInput = z.input<typeof roomInputSchema>;
export type BookingDetailsInput = z.input<typeof bookingDetailsSchema>;
export type BookingCreateInput = z.input<typeof bookingCreateSchema>;
export type BookingUpdateInput = z.input<typeof bookingUpdateSchema>;
