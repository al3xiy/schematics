import type { Metadata } from "next"

import { signUpAction } from "@/app/actions/auth"
import { AuthForm } from "@/components/auth-form"

export const metadata: Metadata = {
  title: "Create an account",
}

export default function SignUpPage() {
  return (
    <main className="page-grid grid grid-cols-1 gap-12 py-16 md:grid-cols-12 md:gap-6 md:py-24">
      <div className="md:col-span-5">
        <div className="flex flex-col gap-4">
          <h1>Create an account</h1>
          <p className="max-w-[44ch] text-graphite">
            An account lets you save designs, keep up to 30 revisions per design,
            share a public viewer and ask the AI to generate or review a design.
          </p>
        </div>
      </div>
      <div className="md:col-span-6 md:col-start-7">
        <div className="border-t border-rule-strong pt-8">
          <AuthForm mode="sign-up" action={signUpAction} />
        </div>
      </div>
    </main>
  )
}
