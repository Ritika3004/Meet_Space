import type { ReactNode } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router";
import { Spinner } from "../../components/ui";
import { useMe } from "./session";

function FullPageLoading() {
  return (
    <div className="grid min-h-screen place-items-center text-fg-muted">
      <Spinner className="size-6" label="Loading" />
    </div>
  );
}

/** Only allow a same-site path as ?next=, so a crafted link can't redirect users to another website. */
export function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useMe();
  const location = useLocation();
  if (isPending) return <FullPageLoading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return children;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { data: user } = useMe();
  if (user?.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useMe();
  const [params] = useSearchParams();
  if (isPending) return <FullPageLoading />;
  if (user) return <Navigate to={safeNext(params.get("next"))} replace />;
  return children;
}
