import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router";
import { registerSchema, type RegisterInput } from "@meetspace/shared";
import { Alert, Button, PasswordField, SelectField, TextField } from "../components/ui";
import { AuthLayout } from "../features/auth/AuthLayout";
import { applyServerErrors } from "../features/auth/applyServerErrors";
import { useRegister } from "../features/auth/session";
import { browserTimeZone, timeZoneOptions } from "../lib/timezones";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export function RegisterPage() {
  useDocumentTitle("Create account");
  const signUp = useRegister();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const zones = useMemo(timeZoneOptions, []);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { timeZone: browserTimeZone() },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signUp.mutateAsync(values);
      navigate("/", { replace: true });
    } catch (err) {
      setFormError(applyServerErrors(err, ["name", "email", "password", "timeZone"], setError));
    }
  });

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Book rooms in your own time zone."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {formError && <Alert tone="danger" title="Couldn't create your account">{formError}</Alert>}
        <TextField label="Full name" autoComplete="name" required error={errors.name?.message} {...register("name")} />
        <TextField label="Work email" type="email" autoComplete="email" required error={errors.email?.message} {...register("email")} />
        <PasswordField label="Password" autoComplete="new-password" required hint="At least 8 characters." error={errors.password?.message} {...register("password")} />
        <SelectField label="Time zone" hint="Bookings are shown in this time zone. You can change it later." options={zones} error={errors.timeZone?.message} {...register("timeZone")} />
        <Button type="submit" loading={signUp.isPending} className="mt-2 w-full">Create account</Button>
      </form>
    </AuthLayout>
  );
}
