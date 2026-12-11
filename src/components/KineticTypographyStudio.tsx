import React from 'react'
import { TypographyStudio } from './typography/TypographyStudio'

interface KineticTypographyStudioProps {
  onBack: () => void
}

export const KineticTypographyStudio: React.FC<KineticTypographyStudioProps> = ({ onBack }) => {
  return <TypographyStudio onBack={onBack} />
}