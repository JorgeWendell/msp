"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { portalSignup } from "@/actions/portal";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

export function PortalSignupForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await portalSignup({ name, login, password });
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
        <BrandLogo />
      </div>
      <div className="space-y-2">
        <h1 className="font-heading text-2xl tracking-tight">
          Criar acesso do portal
        </h1>
        <p className="text-sm text-muted-foreground">
          O usuário é o seu nome seguido do cliente.
        </p>
      </div>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="portal-signup-name">Nome</FieldLabel>
            <Input
              id="portal-signup-name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="portal-signup-login">Usuário</FieldLabel>
            <Input
              id="portal-signup-login"
              autoComplete="username"
              placeholder="Nome@Empresa"
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="portal-signup-password">Senha</FieldLabel>
            <PasswordInput
              id="portal-signup-password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
            />
          </Field>
        </FieldGroup>
        {error ? <FieldError>{error}</FieldError> : null}
        <Button
          type="submit"
          disabled={pending}
          className="h-11 w-full text-sm"
        >
          {pending ? <Loader2 className="animate-spin" /> : null}
          Criar conta
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Já tem acesso?{" "}
        <Link
          href="/portal/login"
          className="font-medium text-primary hover:underline"
        >
          Entrar
        </Link>
      </p>
    </div>
  );
}
