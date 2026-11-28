import { redirect } from "next/navigation";
import { getCurrentSession } from "@/auth/session";

export const instant = false;

export default async function Home() {
  redirect((await getCurrentSession()) ? "/dashboard" : "/login");
}
