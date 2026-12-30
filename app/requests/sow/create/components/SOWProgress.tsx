'use client'

import Link from 'next/link'
import { flushSync } from 'react-dom'
import { Check } from 'lucide-react'
import type { SOWProgressStep } from '../context'

type StepDefinition = {
  id: SOWProgressStep
  label: string
  href: string
}

const STEPS: StepDefinition[] = [
  { id: 'engagement', label: 'Engagement Type', href: '/requests/sow/create' },
  { id: 'scope', label: 'Scope Definition', href: '/requests/sow/create/define' },
  { id: 'financials', label: 'Financials', href: '/requests/sow/create/financials' },
  { id: 'commercials', label: 'Commercials', href: '/requests/sow/create/commercials' },
  { id: 'ai-automation', label: 'AI & Automation', href: '/requests/sow/create/ai-automation' },
  { id: 'review', label: 'Final Review', href: '/requests/sow/create/review' },
]

export function SOWProgress({
  currentStep,
  workType,
  beforeNavigate,
  completedSteps = [],
}: {
  currentStep: SOWProgressStep
  workType?: string
  beforeNavigate?: () => void
  completedSteps?: SOWProgressStep[]
}) {
  const currentIndex = STEPS.findIndex((step) => step.id === currentStep)
  const completedStepSet = new Set(completedSteps)

  return (
    <nav
      aria-label="SOW request progress"
      className="rounded-[16px] border border-[#dce5f1] bg-white px-4 py-3 shadow-[0_10px_30px_-26px_rgba(15,23,42,0.35)]"
    >
      <div className="flex items-center gap-4">
        <span className="shrink-0 rounded-full bg-[#eaf2ff] px-3 py-1.5 text-xs font-bold text-[#2563eb]">
          Step {currentIndex + 1} of {STEPS.length}
        </span>
        <span className="ml-auto text-xs font-semibold text-[#101b3c] sm:hidden">
          {STEPS[currentIndex]?.label}
        </span>
        <ol className="hidden min-w-0 flex-1 items-center sm:flex">
          {STEPS.map((step, index) => {
          const status =
            index === currentIndex
              ? 'active'
              : index < currentIndex || completedStepSet.has(step.id)
                ? 'complete'
                : 'pending'
          const href =
            step.id === 'scope' && workType
              ? `${step.href}?workType=${encodeURIComponent(workType)}`
              : step.href
          const canNavigate =
            index <= currentIndex || completedStepSet.has(step.id)
          const stepContent = (
            <>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition-colors ${
                  status === 'complete'
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : status === 'active'
                      ? 'border-[#2563eb] bg-[#2563eb] text-white shadow-[0_0_0_4px_rgba(37,99,235,0.12)]'
                      : 'border-[#cbd5e1] bg-white text-[#64748b]'
                }`}
              >
                {status === 'complete' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={`hidden truncate text-xs font-semibold lg:block ${
                  status === 'active'
                    ? 'text-[#101b3c]'
                    : status === 'complete'
                      ? 'text-[#334155]'
                      : 'text-[#94a3b8]'
                }`}
              >
                {step.label}
              </span>
            </>
          )

          return (
            <li
              key={step.id}
              className={`flex min-w-0 items-center ${index < STEPS.length - 1 ? 'flex-1' : ''}`}
            >
              {canNavigate ? (
                <Link
                  href={href}
                  onClick={() => {
                    if (beforeNavigate) flushSync(beforeNavigate)
                  }}
                  aria-current={status === 'active' ? 'step' : undefined}
                  className="flex min-w-0 items-center gap-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  {stepContent}
                </Link>
              ) : (
                <div
                  aria-disabled="true"
                  className="flex min-w-0 cursor-not-allowed items-center gap-2"
                >
                  {stepContent}
                </div>
              )}
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={`mx-3 h-px min-w-3 flex-1 ${
                    status === 'complete' ? 'bg-emerald-300' : 'bg-[#dbe3ee]'
                  }`}
                />
              ) : null}
            </li>
          )
        })}
        </ol>
      </div>
    </nav>
  )
}
