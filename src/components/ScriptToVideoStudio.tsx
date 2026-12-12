import React from 'react'
import { ScriptToVideoApp } from './scriptToVideo/ScriptToVideoApp'

interface ScriptToVideoStudioProps {
  onBack: () => void
}

export const ScriptToVideoStudio: React.FC<ScriptToVideoStudioProps> = ({ onBack }) => {
  return <ScriptToVideoApp onBack={onBack} />
}