'use client'
// The full plan bento: status, first aid, actions, nearby help, SOS, highlights, timeline and handoffs.
import { FirstAidCard } from '@/components/results/FirstAidCard'
import { HandoffPanel } from '@/components/results/HandoffPanel'
import { MessyToStructured } from '@/components/results/MessyToStructured'
import { NearbyHelpPanel } from '@/components/results/NearbyHelpPanel'
import { ActionList } from '@/components/results/ActionList'
import { SosShareCard } from '@/components/results/SosShareCard'
import { StatusCard } from '@/components/results/StatusCard'
import { VerificationTimeline } from '@/components/results/VerificationTimeline'
import { useNearbyHelp } from '@/hooks/useNearbyHelp'
import type { BridgePlan, Coordinates } from '@/lib/types/bridgeTypes'

export function PlanBento({
  plan,
  location,
}: Readonly<{ plan: BridgePlan; location: Coordinates | undefined }>) {
  const nearby = useNearbyHelp(location)
  return (
    <div className="result-grid">
      <StatusCard plan={plan} />
      <FirstAidCard guides={plan.firstAid} />
      <ActionList plan={plan} location={location} />
      <NearbyHelpPanel state={nearby} origin={location} />
      <SosShareCard plan={plan} location={location} />
      <MessyToStructured plan={plan} />
      <VerificationTimeline plan={plan} />
      <HandoffPanel handoffs={plan.handoffs} />
    </div>
  )
}
