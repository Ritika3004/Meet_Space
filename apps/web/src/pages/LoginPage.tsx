import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loginSchema, type LoginInput } from "@meetspace/shared";
import { Alert, Button, PasswordField, TextField } from "../components/ui";
import { AuthLayout } from "../features/auth/AuthLayout";
import { applyServerErrors } from "../features/auth/applyServerErrors";
import { safeNext } from "../features/auth/guards";
import { useLogin } from "../features/auth/session";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const DEMO = [
  { name: "Priya", role: "Employee · IST", email: "priya@meetspace.dev", password: "Priya@12345" },
  { name: "Arjun", role: "Employee · London", email: "arjun@meetspace.dev", password: "Arjun@12345" },
  { name: "Meera", role: "Admin", email: "admin@meetspace.dev", password: "Admin@12345" },
];

export function LoginPage() {
  useDocumentTitle("Sign in");
  const login = useLogin();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, setValue, formState: { errors } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login.mutateAsync(values);
      navigate(safeNext(params.get("next")), { replace: true });
    } catch (err) {
      setFormError(applyServerErrors(err, ["email", "password"], setError));
    }
  });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to find and book meeting rooms."
      footer={<>New here? <Link to="/register" className="font-semibold text-primary hover:underline">Create an account</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <Alert tone="danger" title="Couldn't sign you in">{formError}</Alert>}
        <TextField label="Email" type="email" autoComplete="email" required error={errors.email?.message} {...register("email")} />
        <PasswordField label="Password" autoComplete="current-password" required error={errors.password?.message} {...register("password")} />
        <Button type="submit" loading={login.isPending} className="mt-2 w-full">Sign in</Button>
      </form>
      {import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== "false" && (
        <section aria-labelledby="demo-heading" className="mt-6 border-t border-border pt-5">
          <h2 id="demo-heading" className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Try a demo account</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {DEMO.map((d) => (
              <button
                key={d.email}
                type="button"
                disabled={login.isPending}
                onClick={() => {
                  setValue("email", d.email);
                  setValue("password", d.password);
                  void onSubmit();
                }}
                className="group flex flex-col items-center gap-1 rounded-control border border-border bg-surface px-2 py-3 text-center transition hover:-translate-y-0.5 hover:border-primary hover:shadow-card disabled:opacity-60"
              >
                <span aria-hidden className="grid size-8 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary transition group-hover:bg-primary group-hover:text-primary-fg">{d.name[0]}</span>
                <span className="text-sm font-semibold">{d.name}</span>
                <span className="text-xs text-fg-muted">{d.role}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </AuthLayout>
  );
}
