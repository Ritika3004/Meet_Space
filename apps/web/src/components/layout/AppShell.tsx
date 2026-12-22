import { useMemo } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import { CalendarDays, Globe, LayoutDashboard, ListChecks, LogOut, Search } from "lucide-react";
import { useLogout, useMe, useUpdateTimeZone } from "../../features/auth/session";
import { ThemeSwitch } from "../../features/theme/theme";
import { timeZoneOptions } from "../../lib/timezones";
import { cn } from "../../lib/cn";
import { Button, useToast } from "../ui";
import { Logo } from "./Logo";

const NAV = [
  { to: "/", label: "Find a room", Icon: Search, end: true },
  { to: "/calendar", label: "Calendar", Icon: CalendarDays },
  { to: "/bookings", label: "My bookings", Icon: ListChecks },
];

const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

/**
 * One header element: a top bar on small screens, a fixed left sidebar from `lg` up.
 * (A single DOM tree for both, so there is only ever one "Main" navigation landmark.)
 */
export function AppShell() {
  const { data: user } = useMe();
  const logout = useLogout();
  const updateTz = useUpdateTimeZone();
  const toast = useToast();
  const navigate = useNavigate();
  const zones = useMemo(() => timeZoneOptions(user?.timeZone), [user?.timeZone]);
  const nav = user?.role === "admin" ? [...NAV, { to: "/admin", label: "Admin", Icon: LayoutDashboard }] : NAV;

  return (
    <div className="min-h-screen lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:shadow-raised">
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 lg:h-full lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-0 lg:px-4 lg:py-5">
          <NavLink to="/" aria-label="MeetSpace home" className="rounded-control lg:mb-8 lg:px-2"><Logo /></NavLink>

          <nav aria-label="Main" className="order-3 w-full lg:order-none">
            <p className="mb-2 hidden px-3 text-[11px] font-semibold uppercase tracking-wider text-fg-muted lg:block">Workspace</p>
            <ul className="flex gap-1 overflow-x-auto lg:flex-col">
              {nav.map(({ to, label, Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cn(
                        "group flex items-center gap-3 whitespace-nowrap rounded-control px-3 py-2 text-sm font-medium transition-colors",
                        isActive ? "bg-primary-soft text-primary" : "text-fg-muted hover:bg-surface-muted hover:text-fg",
                      )
                    }
                  >
                    <Icon aria-hidden className="size-[18px]" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-2 lg:mt-auto lg:ml-0 lg:flex-col lg:items-stretch lg:gap-3">
            <label className="hidden items-center gap-2 rounded-control text-xs text-fg-muted md:flex lg:flex-col lg:items-stretch lg:gap-1.5">
              <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider lg:text-[11px]"><Globe aria-hidden className="size-3.5" />Time zone</span>
              <select
                value={user?.timeZone}
                disabled={updateTz.isPending}
                onChange={(e) =>
                  updateTz.mutate(e.target.value, {
                    onSuccess: (u) => toast({ message: `Times now shown in ${u.timeZone.replaceAll("_", " ")}.`, tone: "info" }),
                    onError: (err) => toast({ message: err.message, tone: "danger" }),
                  })
                }
                className="h-9 max-w-52 rounded-control border border-border bg-surface px-2 text-sm text-fg shadow-sm lg:max-w-none"
              >
                {zones.map((z) => (
                  <option key={z.value} value={z.value}>{z.label}</option>
                ))}
              </select>
            </label>
            <ThemeSwitch />
            <div className="flex items-center gap-3 lg:rounded-card lg:border lg:border-border lg:bg-surface-muted lg:p-2.5">
              <span aria-hidden className="hidden size-9 shrink-0 place-items-center rounded-full bg-brand-gradient text-sm font-bold text-white sm:grid">{initials(user?.name)}</span>
              <div className="hidden min-w-0 flex-1 sm:block">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="text-xs capitalize text-fg-muted">{user?.role}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                icon={<LogOut aria-hidden className="size-4" />}
                loading={logout.isPending}
                onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) })}
                className="lg:px-2"
              >
                <span className="lg:sr-only">Sign out</span>
              </Button>
            </div>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[88rem] px-4 py-8 focus:outline-none sm:px-6 lg:px-10 lg:py-10">
        <Outlet />
      </main>
    </div>
  );
}
