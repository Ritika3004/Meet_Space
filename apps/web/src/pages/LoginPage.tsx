import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router";
import { loginSchema, type LoginInput } from "@meetspace/shared";
import { Alert, Button, TextField } from "../components/ui";
import { AuthLayout } from "../features/auth/AuthLayout";
import { applyServerErrors } from "../features/auth/applyServerErrors";
import { safeNext } from "../features/auth/guards";
import { useLogin } from "../features/auth/session";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export function LoginPage() {
  useDocumentTitle("Sign in");
  const login = useLogin();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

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
        <TextField label="Password" type="password" autoComplete="current-password" required error={errors.password?.message} {...register("password")} />
        <Button type="submit" loading={login.isPending} className="mt-2 w-full">Sign in</Button>
      </form>
      {import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== "false" && (
        <Alert tone="info" title="Demo accounts" className="mt-6">
          admin@meetspace.dev / Admin@12345<br />priya@meetspace.dev / Priya@12345
        </Alert>
      )}
    </AuthLayout>
  );
}
