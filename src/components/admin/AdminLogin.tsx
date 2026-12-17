import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Mode = "signin" | "signup" | "forgot";

function authMessage(message: string): string {
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(message)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/already registered/i.test(message)) return "Este e-mail já tem cadastro. Use “Entrar”.";
  if (/password/i.test(message)) return "Escolha uma senha mais forte, com pelo menos 8 caracteres.";
  return "Não foi possível concluir. Tente novamente em instantes.";
}

export function AdminLogin() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const mail = email.trim().toLowerCase();
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (error) toast.error(authMessage(error.message));
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/admin` },
        });
        if (error) toast.error(authMessage(error.message));
        else if (!data.session) setNotice("Enviamos um link de confirmação para o seu e-mail. Abra-o para ativar o acesso.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) toast.error(authMessage(error.message));
        else setNotice("Se este e-mail tiver cadastro, você receberá um link para criar uma nova senha.");
      }
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/admin`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) toast.error("Não foi possível entrar com o Google. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "signin" ? "Área administrativa" : mode === "signup" ? "Criar acesso" : "Recuperar senha";

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="mx-auto block w-40">
          <img src="/logo.png" alt="Lu Art Fest — voltar ao site" width={900} height={513} />
        </Link>
        <div className="mt-6 rounded-md border border-border bg-surface p-7">
          <h1 className="text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Informe seu e-mail para receber o link de redefinição."
              : "Acesso restrito à equipe da Lu Art Fest."}
          </p>

          {notice && (
            <p role="status" className="mt-5 rounded-sm bg-accent px-3.5 py-3 text-sm text-accent-foreground">
              {notice}
            </p>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="admin-email">E-mail</Label>
              <Input id="admin-email" type="email" required autoComplete="email" maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 h-11" />
            </div>
            {mode !== "forgot" && (
              <div>
                <Label htmlFor="admin-password">Senha</Label>
                <Input
                  id="admin-password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 h-11"
                />
              </div>
            )}
            <Button type="submit" size="xl" className="w-full" disabled={busy}>
              {mode === "signin" ? "Entrar" : mode === "signup" ? "Criar acesso" : "Enviar link"}
            </Button>
          </form>

          {mode !== "forgot" && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
              </div>
              <button
                type="button"
                onClick={google}
                disabled={busy}
                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-md border text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F", paddingInline: 12, gap: 10 }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                Continuar com o Google
              </button>
            </>
          )}

          <div className="mt-6 flex flex-col gap-2 text-sm">
            {mode === "signin" ? (
              <>
                <button type="button" className="cursor-pointer text-left text-primary underline-offset-4 hover:underline" onClick={() => { setMode("forgot"); setNotice(null); }}>
                  Esqueci minha senha
                </button>
                <button type="button" className="cursor-pointer text-left text-primary underline-offset-4 hover:underline" onClick={() => { setMode("signup"); setNotice(null); }}>
                  Primeiro acesso? Criar senha
                </button>
              </>
            ) : (
              <button type="button" className="cursor-pointer text-left text-primary underline-offset-4 hover:underline" onClick={() => { setMode("signin"); setNotice(null); }}>
                Voltar para o login
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
