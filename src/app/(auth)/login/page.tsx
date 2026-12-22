import { AuthError } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthBrand } from "@/app/auth-brand";
import { AuthNav } from "@/app/auth-nav";
import { BuildStamp } from "@/app/build-stamp";
import { PasswordField } from "@/app/password-field";
import { signIn } from "@/lib/auth";
import { INVALID_CREDENTIALS, verifyLogin } from "@/modules/access/login";
import { createLogin2faToken, userRequiresTotp } from "@/modules/access/login-2fa";
import { safeNextPath } from "@/modules/access/paths";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; pending?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);

  async function login(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const destination = safeNextPath(String(formData.get("next") ?? ""));
    const verified = await verifyLogin(email, password);
    if (!verified.ok) {
      if (verified.code === "pending") {
        redirect(`/login?next=${encodeURIComponent(destination)}&pending=1`);
      }
      redirect(`/login?next=${encodeURIComponent(destination)}&error=1`);
    }
    if (await userRequiresTotp(verified.userId)) {
      const ticket = await createLogin2faToken(verified.userId, verified.email);
      redirect(
        `/login/verify-2fa?token=${encodeURIComponent(ticket)}&next=${encodeURIComponent(destination)}`,
      );
    }
    try {
      await signIn("credentials", { email, password, redirectTo: destination });
    } catch (error) {
      if (error instanceof AuthError && error.type === "CredentialsSignin") {
        redirect(`/login?next=${encodeURIComponent(destination)}&error=1`);
      }
      throw error;
    }
  }

  return (
    <div className="auth-page">
      <main className="auth-card">
        <AuthBrand />
        <h1 id="login-heading">Entrar</h1>
        <p className="lede">Inicia sesión con el correo y la contraseña de tu organización.</p>
        {params.error ? <p className="error">{INVALID_CREDENTIALS}</p> : null}
        {params.pending ? (
          <p className="notice">
            Tu solicitud aún no está aprobada. Cuando el administrador la autorice, te enviaremos el acceso por
            correo.
          </p>
        ) : null}
        <form action={login} className="stack" aria-labelledby="login-heading">
          <input type="hidden" name="next" value={next} />
          <label htmlFor="login-email">
            Correo electrónico
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
            />
          </label>
          <PasswordField name="password" label="Contraseña" autoComplete="current-password" />
          <div className="actions">
            <button className="full" type="submit">
              Entrar
            </button>
          </div>
        </form>
        <p>
          <Link href="/reset">¿Olvidaste tu contraseña?</Link>
        </p>
        <AuthNav links={[{ href: "/signup", label: "Crear organización" }]} />
        <BuildStamp />
      </main>
    </div>
  );
}
