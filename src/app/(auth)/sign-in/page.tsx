import type { Metadata } from "next"

import { signInAction } from "@/app/actions/auth"
import { AuthForm } from "@/components/auth-form"

export const metadata: Metadata = {
  title: "Sign in",
}

export default function SignInPage() {
  return (
    <main className="page-grid relative grid grid-cols-1 gap-12 py-16 md:grid-cols-12 md:gap-6 md:py-24">
      <div className="md:col-span-5">
        <div className="flex flex-col gap-4">
          <h1>Sign in</h1>
          <p className="max-w-[44ch] text-graphite">
            Save designs, keep revisions, share a read-only link and use the AI
            review and generation tools.
          </p>
        </div>
      </div>
      <div className="md:col-span-6 md:col-start-7">
        <div className="border-t border-rule-strong pt-8">
          <AuthForm mode="sign-in" action={signInAction} />
        </div>
      </div>
    </main>
  )
}
