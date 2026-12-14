"use client"

import Link from "next/link"
import { useActionState } from "react"

import type { AuthFormState } from "@/app/actions/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface AuthFormProps {
  mode: "sign-in" | "sign-up"
  action: (
    state: AuthFormState | null,
    formData: FormData,
  ) => Promise<AuthFormState>
}

export function AuthForm({ mode, action }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, null)
  const isSignUp = mode === "sign-up"

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {isSignUp ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="name" className="ui-small text-ink">
            Name
          </Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Ada Lovelace"
            required
          />
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="ui-small text-ink">
          Email
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className="ui-small text-ink">
          Password
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          placeholder={isSignUp ? "At least 8 characters" : "Your password"}
          required
        />
      </div>

      {state?.error ? (
        <p className="text-[13px] leading-5 text-alert" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-col gap-4">
        <Button type="submit" disabled={pending} className="w-full">
          {pending
            ? isSignUp
              ? "Creating account"
              : "Signing in"
            : isSignUp
              ? "Create account"
              : "Sign in"}
        </Button>
        <p className="caption">
          {isSignUp ? "Already have an account? " : "New to Schematics? "}
          <Link
            href={isSignUp ? "/sign-in" : "/sign-up"}
            className="text-draft underline underline-offset-4"
          >
            {isSignUp ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </form>
  )
}
