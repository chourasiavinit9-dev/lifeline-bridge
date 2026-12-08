'use client'
// The client app: provides the language and lays the presentational cards out in the Volt Bento grid.
import { HowItWorksCard, SafetyCard, WaveformStrip } from '@/components/bento/InfoCards'
import { AboutCard, HeroCard } from '@/components/bento/IntroCards'
import { AppHeader } from '@/components/layout/AppHeader'
import { AppFooter, BackgroundBlobs, StickyActionBar } from '@/components/layout/PageChrome'
import { OfflineEmergencyCard } from '@/components/offline/OfflineEmergencyCard'
import { ResultSection } from '@/components/results/ResultSection'
import { ExamplePills } from '@/components/workbench/ExamplePills'
import { InputWorkbench } from '@/components/workbench/InputWorkbench'
import { LanguageProvider, useLanguage } from '@/hooks/useLanguage'
import { useOfflineSupport } from '@/hooks/useOfflineSupport'
import { useWorkbench, type Workbench } from '@/hooks/useWorkbench'

function BentoGrid({ workbench }: Readonly<{ workbench: Workbench }>) {
  return (
    <div className="bento">
      <HeroCard />
      <AboutCard />
      <InputWorkbench workbench={workbench} />
      <ExamplePills onPick={workbench.applyExample} />
      <HowItWorksCard />
      <WaveformStrip isActive={workbench.dictation.isListening} />
      <SafetyCard />
    </div>
  )
}

function AppShell() {
  const { language } = useLanguage()
  const workbench = useWorkbench(language)
  const offline = useOfflineSupport()
  const isBusy = workbench.bridgeState.phase === 'loading'
  return (
    <>
      <BackgroundBlobs />
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page">
        {offline.isOffline && <OfflineEmergencyCard lastPlan={offline.lastPlan} />}
        <BentoGrid workbench={workbench} />
        <ResultSection state={workbench.bridgeState} location={workbench.geolocation.coordinates} />
      </main>
      <AppFooter />
      <StickyActionBar isBusy={isBusy} onBridge={workbench.submit} />
    </>
  )
}

export function LifeLineApp() {
  return (
    <LanguageProvider>
      <AppShell />
    </LanguageProvider>
  )
}
