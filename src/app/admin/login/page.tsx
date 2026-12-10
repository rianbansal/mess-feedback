import LoginForm from "./LoginForm";

export const metadata = { title: "Staff login · Mess Feedback" };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const { denied } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Mess staff login</h1>
        <p className="mt-1 text-sm text-stone-600">For mess staff and the mess committee only.</p>
      </div>
      {denied && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">This account isn&apos;t an active staff or admin account.</p>
      )}
      <LoginForm />
    </main>
  );
}
