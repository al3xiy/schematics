"use server"

import { redirect } from "next/navigation"
import { z } from "zod"

import { auth } from "@/lib/auth/server"

export interface AuthFormState {
  error: string | null
}

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
})

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
})

export async function signInAction(
  _prev: AuthFormState | null,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." }
  }

  const { error } = await auth.signIn.email(parsed.data)
  if (error) {
    return { error: error.message || "Couldn't sign in. Check your email and password." }
  }

  redirect("/dashboard")
}

export async function signUpAction(
  _prev: AuthFormState | null,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." }
  }

  const { error } = await auth.signUp.email(parsed.data)
  if (error) {
    return { error: error.message || "Couldn't create the account. Try again." }
  }

  redirect("/dashboard")
}

export async function signOutAction() {
  await auth.signOut()
  redirect("/")
}
