import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { GET as getAdmin } from "../api/[...path]/route";
import { AdminPortal } from "./portal";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (process.env.ADMIN_SURFACE === "private") return <AdminPortal />;
  if (process.env.ADMIN_SURFACE === "public") notFound();

  const cookie = (await headers()).get("cookie");
  if (!cookie) notFound();
  const response = await getAdmin(
    new Request("https://localhost/api/admin", { headers: { cookie } }),
  );
  if (!response.ok) notFound();
  const { user, stats, courses } = await response.json();
  return <AdminPortal initial={{ user, stats, courses }} />;
}
