'use client'
// Example pills: one tap fills the workbench with a realistic messy input for each input type.
import { useLanguage } from '@/hooks/useLanguage'
import { EXAMPLE_INPUTS, type ExampleInput } from '@/lib/constants/examples'

export function ExamplePills({ onPick }: Readonly<{ onPick: (example: ExampleInput) => void }>) {
  const { t } = useLanguage()
  return (
    <section
      id="examples"
      className="card card--examples surface-white"
      aria-labelledby="examples-title"
    >
      <h2 id="examples-title">{t('examplesTitle')}</h2>
      <ul className="pill-list">
        {EXAMPLE_INPUTS.map((example) => (
          <li key={example.id}>
            <button type="button" className="pill pill--lime" onClick={() => onPick(example)}>
              {t(example.labelKey)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
