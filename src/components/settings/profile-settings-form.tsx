"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  updateProfileAction,
  type ProfileActionState,
} from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: ProfileActionState = {};

export function ProfileSettingsForm({
  name,
  email,
}: {
  name: string;
  email: string;
}) {
  const [nameInput, setNameInput] = useState(name);
  const [state, formAction, pending] = useActionState(
    updateProfileAction,
    initialState,
  );
  const router = useRouter();

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [router, state.success]);

  return (
    <form action={formAction} className="max-w-xl space-y-5">
      <div className="space-y-2">
        <Label htmlFor="profile-name">Name</Label>
        <Input
          id="profile-name"
          name="name"
          value={nameInput}
          onChange={(event) => setNameInput(event.target.value)}
          autoComplete="name"
          minLength={2}
          maxLength={100}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-email">Email address</Label>
        <Input
          id="profile-email"
          type="email"
          value={email}
          readOnly
          aria-describedby="profile-email-note"
        />
        <p id="profile-email-note" className="text-muted-foreground text-xs">
          Email changes are not available in settings.
        </p>
      </div>
      {state.error && (
        <p
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p
          role="status"
          className="border-primary/20 bg-primary/5 rounded-md border px-3 py-2 text-sm"
        >
          {state.success}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving profile..." : "Save profile"}
      </Button>
    </form>
  );
}
