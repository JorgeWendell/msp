"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { portalLogin } from "@/actions/portal";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

export function PortalLoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await portalLogin({ login, password });
    setPending(false);
    if (result.serverError) {
      setError(result.serverError);
      toast.error(result.serverError);
      return;
    }
    router.push("/portal");
    router.refresh();
  }

  return (
    <div className="flex w-full max-w-md flex-col gap-8">
      <div className="lg:hidden">
        <BrandLogo className="h-24 w-80" priority />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium tracking-[0.22em] text-primary uppercase">
          Portal do cliente
        </p>
        <h1 className="font-heading text-3xl tracking-tight">Entrar</h1>
        <p className="text-sm text-muted-foreground">
          Use o usuário seguido do nome do cliente. Ex.: maria@Interno
        </p>
      </div>
      <form onSubmit={handleSubmit} className="grid gap-5">
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel htmlFor="portal-login">Usuário</FieldLabel>
            <Input
              id="portal-login"
              autoComplete="username"
              className="h-11"
              placeholder="maria@Interno"
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="portal-password">Senha</FieldLabel>
            <PasswordInput
              id="portal-password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>
        </FieldGroup>
        {error ? <FieldError>{error}</FieldError> : null}
        <Button type="submit" disabled={pending} className="h-11 w-full text-sm">
          {pending ? <Loader2 className="animate-spin" /> : null}
          Entrar
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Ainda não tem acesso?{" "}
        <Link href="/portal/signup" className="font-medium text-primary hover:underline">
          Criar conta
        </Link>
      </p>
      <p className="text-sm text-muted-foreground">
        Acesso da equipe?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Entrar no painel
        </Link>
      </p>
    </div>
  );
}
