"use client";
import { useSession } from "next-auth/react";
import LoginActivityView from "@/app/components/LoginActivityView";

export default function TeacherLoginActivityPage() {
  const { data: session } = useSession();
  return <LoginActivityView token={session?.accessToken} role="teacher" />;
}
