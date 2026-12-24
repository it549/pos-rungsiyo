"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { COMPANY_NAME } from "@/lib/brand";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { BrandFooter } from "@/components/BrandFooter";
import { useTranslation } from "@/components/I18nProvider";
import { api, ApiError } from "@/lib/api";

type LoginForm = { email: string; password: string };

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [serverError, setServerError] = useState<string | null>(null);
  const loginSchema = useMemo(
    () =>
      z.object({
        email: z.string().trim().toLowerCase().email(t("login.invalidEmail")),
        password: z.string().min(1, t("login.passwordRequired")),
      }),
    [t]
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginForm) {
    setServerError(null);
    try {
      await api.post("/auth/login", values);
      router.replace("/dashboard");
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : t("login.failed"));
    }
  }

  return (
    <main className="grid min-h-screen flex-1 bg-background lg:grid-cols-2">
      <section className="tile-dark hidden flex-col justify-center gap-4 px-14 lg:flex">
        <p className="accent-rule text-3xl font-semibold leading-snug">{COMPANY_NAME}</p>
        <p className="max-w-md text-white/75">{t("login.tagline")}</p>
      </section>
      <div className="flex flex-col items-center justify-center gap-6 px-4 py-10">
      <Card className="w-full max-w-sm p-8">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Image src="/logo-full.png" alt="" width={480} height={119} className="h-auto w-full max-w-[17rem]" priority />
          <h1 className="text-xl font-semibold text-foreground">{t("login.title")}</h1>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <Field
            label={t("login.email")}
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <Field
            label={t("login.password")}
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register("password")}
          />
          {serverError && (
            <p role="alert" className="text-sm text-danger">
              {serverError}
            </p>
          )}
          <Button type="submit" disabled={isSubmitting} className="mt-2 w-full">
            {isSubmitting ? t("login.signingIn") : t("login.signIn")}
          </Button>
        </form>
      </Card>
      <BrandFooter />
      </div>
    </main>
  );
}
