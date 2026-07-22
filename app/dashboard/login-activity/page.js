"use client";
import { useSession } from "next-auth/react";
import LoginActivityView from "@/app/components/LoginActivityView";

export default function AdminLoginActivityPage() {
  const { data: session } = useSession();
  return <LoginActivityView token={session?.accessToken} role="admin" />;
}
