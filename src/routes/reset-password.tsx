import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — Lu Art Fest" },
      { name: "description", content: "Defina uma nova senha para o painel da Lu Art Fest." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Nova senha — Lu Art Fest" },
      { property: "og:description", content: "Defina uma nova senha para o painel da Lu Art Fest." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (isRecovery && session)) setReady("ok");
    });
    void supabase.auth.getSession().then(({ data: d }) => {
      setReady((prev) => (prev === "ok" ? prev : d.session && isRecovery ? "ok" : prev));
    });
    const timeout = window.setTimeout(() => setReady((prev) => (prev === "checking" ? "invalid" : prev)), 4000);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timeout);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Não foi possível salvar a senha. Use pelo menos 8 caracteres e evite senhas muito comuns.");
      return;
    }
    toast.success("Senha atualizada.");
    void navigate({ to: "/admin" });
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm rounded-md border border-border bg-surface p-7">
        <h1 className="text-3xl">Nova senha</h1>
        {ready === "checking" && <p className="mt-3 text-sm text-muted-foreground">Validando o link…</p>}
        {ready === "invalid" && (
          <>
            <p className="mt-3 text-sm text-muted-foreground">
              Este link expirou ou já foi usado. Peça um novo em “Esqueci minha senha”.
            </p>
            <Button asChild className="mt-6 w-full">
              <Link to="/admin">Ir para o login</Link>
            </Button>
          </>
        )}
        {ready === "ok" && (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <Label htmlFor="new-password">Nova senha</Label>
              <Input id="new-password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 h-11" />
            </div>
            <Button type="submit" size="xl" className="w-full" disabled={busy}>
              Salvar nova senha
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
