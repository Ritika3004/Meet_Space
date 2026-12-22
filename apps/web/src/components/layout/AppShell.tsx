import { useMemo } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import { CalendarDays, LayoutDashboard, ListChecks, LogOut, Search } from "lucide-react";
import { useLogout, useMe, useUpdateTimeZone } from "../../features/auth/session";
import { timeZoneOptions } from "../../lib/timezones";
import { cn } from "../../lib/cn";
import { Button, useToast } from "../ui";
import { Logo } from "./Logo";
import { ThemeSwitch } from "../../features/theme/theme";

const NAV = [
  { to: "/", label: "Find a room", Icon: Search, end: true },
  { to: "/calendar", label: "Calendar", Icon: CalendarDays },
  { to: "/bookings", label: "My bookings", Icon: ListChecks },
];

export function AppShell() {
  const { data: user } = useMe();
  const logout = useLogout();
  const updateTz = useUpdateTimeZone();
  const toast = useToast();
  const navigate = useNavigate();
  const zones = useMemo(() => timeZoneOptions(user?.timeZone), [user?.timeZone]);
  const nav = user?.role === "admin" ? [...NAV, { to: "/admin", label: "Admin", Icon: LayoutDashboard }] : NAV;

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:shadow">
        Skip to main content
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <NavLink to="/" aria-label="MeetSpace home"><Logo /></NavLink>
          <nav aria-label="Main" className="order-3 w-full sm:order-none sm:w-auto">
            <ul className="flex gap-1 overflow-x-auto">
              {nav.map(({ to, label, Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-sm font-medium",
                        isActive ? "bg-primary-soft text-primary" : "text-fg-muted hover:bg-surface-muted hover:text-fg",
                      )
                    }
                  >
                    <Icon aria-hidden className="size-4" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <ThemeSwitch />
            <label className="hidden items-center gap-2 text-sm text-fg-muted md:flex">
              <span>Time zone</span>
              <select
                value={user?.timeZone}
                disabled={updateTz.isPending}
                onChange={(e) =>
                  updateTz.mutate(e.target.value, {
                    onSuccess: (u) => toast({ message: `Times now shown in ${u.timeZone.replaceAll("_", " ")}.`, tone: "info" }),
                    onError: (err) => toast({ message: err.message, tone: "danger" }),
                  })
                }
                className="h-8 max-w-48 rounded-control border border-border-strong bg-surface px-2 text-sm text-fg"
              >
                {zones.map((z) => (
                  <option key={z.value} value={z.value}>{z.label}</option>
                ))}
              </select>
            </label>
            <span className="hidden text-sm font-medium sm:inline" aria-label={`Signed in as ${user?.name}`}>{user?.name}</span>
            <Button
              variant="ghost"
              size="sm"
              icon={<LogOut aria-hidden className="size-4" />}
              loading={logout.isPending}
              onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) })}
            >
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 focus:outline-none">
        <Outlet />
      </main>
    </div>
  );
}
