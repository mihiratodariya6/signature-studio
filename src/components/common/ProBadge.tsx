import React from 'react'
import { Crown, Gem } from 'lucide-react'
import {
  FEATURE_ACCESS,
  getFeatureBadgeLabel,
  type FeatureId,
} from '../../config/featureAccess'

interface ProBadgeProps {
  featureId: FeatureId
  compact?: boolean
  className?: string
}

export const ProBadge: React.FC<ProBadgeProps> = ({
  featureId,
  compact = false,
  className = '',
}) => {
  const label = getFeatureBadgeLabel(featureId)
  if (!label) return null

  const isComingSoon = FEATURE_ACCESS[featureId].tier === 'COMING_SOON'

  return (
    <span
      title={
        isComingSoon
          ? 'Planned for a future Signature Pro release'
          : 'Free during Phase 1 — classified for future Signature Pro'
      }
      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${
        isComingSoon
          ? 'border-violet-400/35 bg-violet-500/10 text-violet-300'
          : 'border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-violet-500/15 to-cyan-500/15 text-amber-200'
      } ${className}`}
    >
      {isComingSoon ? (
        <Gem className="h-2.5 w-2.5 shrink-0 text-violet-300" />
      ) : (
        <Crown className="h-2.5 w-2.5 shrink-0 text-amber-300" />
      )}
      <span>{compact ? (isComingSoon ? 'SOON' : 'PRO') : label}</span>
    </span>
  )
}