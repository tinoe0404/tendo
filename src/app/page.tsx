import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";

export const instant = false;

export default async function Home() {
  await connection();
  redirect((await getCurrentSession()) ? "/dashboard" : "/login");
}
