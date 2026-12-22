import { redirect } from "next/navigation";
import { AuthBrand } from "@/app/auth-brand";
import { AuthNav } from "@/app/auth-nav";
import { createOrganization } from "@/modules/access/create-organization";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; pending?: string }>;
}) {
  const params = await searchParams;

  async function signup(formData: FormData) {
    "use server";
    const result = await createOrganization({
      organizationName: String(formData.get("organizationName") ?? ""),
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
    });
    if (!result.ok) {
      redirect(`/signup?error=${encodeURIComponent(result.message)}`);
    }
    redirect("/signup?pending=1");
  }

  if (params.pending) {
    return (
      <div className="auth-page">
        <main className="auth-card stack">
          <AuthBrand />
          <h1>Solicitud recibida</h1>
          <p className="lede">
            Registramos tu organización. Un administrador debe aprobarla antes de que puedas entrar al panel. Te
            avisaremos por correo con tus credenciales de acceso cuando esté listo.
          </p>
          <AuthNav links={[{ href: "/login", label: "Ir a iniciar sesión" }]} />
        </main>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <main className="auth-card">
        <AuthBrand />
        <h1 id="signup-heading">Crear organización</h1>
        <p className="lede">
          Envía tu solicitud. Tras la aprobación del administrador recibirás el acceso y una contraseña segura por
          correo.
        </p>
        {params.error ? <p className="error">{params.error}</p> : null}
        <form action={signup} className="stack" aria-labelledby="signup-heading">
          <label htmlFor="signup-org">
            Nombre de la organización
            <input id="signup-org" name="organizationName" required autoComplete="organization" />
          </label>
          <label htmlFor="signup-name">
            Tu nombre
            <input id="signup-name" name="name" required autoComplete="name" />
          </label>
          <label htmlFor="signup-email">
            Correo
            <input id="signup-email" name="email" type="email" required autoComplete="email" />
          </label>
          <button className="full" type="submit">
            Enviar solicitud
          </button>
        </form>
        <AuthNav links={[{ href: "/login", label: "Ya tengo acceso" }]} />
      </main>
    </div>
  );
}
