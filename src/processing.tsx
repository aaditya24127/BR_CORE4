import * as Dialog from '@radix-ui/react-dialog'
import { Sparkles } from 'lucide-react'
import './journey.css'

export function processingDelay() {
  return new Promise<void>((resolve) =>
    window.setTimeout(
      resolve,
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 180 : 3000,
    ),
  )
}
export function Processing() {
  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="br-frost" />
        <Dialog.Content
          className="br-processing"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <div className="br-processing-icon" aria-hidden="true">
            <div className="br-orbit">
              <Sparkles />
            </div>
            <div className="br-crystal">
              <i />
              <i />
              <i />
            </div>
          </div>
          <Dialog.Title>Processing your request</Dialog.Title>
          <Dialog.Description>Looking for requirements and missing details</Dialog.Description>
          <div className="br-progress" role="progressbar" aria-label="Analysing request">
            <i />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
