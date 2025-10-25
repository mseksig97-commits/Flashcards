/**
 * FeedbackOverlay - Visual feedback component for answer selection
 */

import React from 'react'
import { X, RotateCcw, Check } from 'lucide-react'
import type { AnswerKind } from '../types/flashcards'

interface FeedbackOverlayProps {
  isVisible: boolean
  answerKind: AnswerKind | null
}

export default function FeedbackOverlay({ isVisible, answerKind }: FeedbackOverlayProps) {
  if (!isVisible || !answerKind) return null

  const getFeedbackConfig = () => {
    switch (answerKind) {
      case 'faux':
        return {
          icon: <X className="w-8 h-8" />,
          bgColor: 'bg-red-100',
          borderColor: 'border-red-300',
          iconColor: 'text-red-600'
        }
      case 'revoir':
        return {
          icon: <RotateCcw className="w-8 h-8" />,
          bgColor: 'bg-yellow-100',
          borderColor: 'border-yellow-300',
          iconColor: 'text-yellow-600'
        }
      case 'juste':
        return {
          icon: <Check className="w-8 h-8" />,
          bgColor: 'bg-green-100',
          borderColor: 'border-green-300',
          iconColor: 'text-green-600'
        }
      default:
        return null
    }
  }

  const config = getFeedbackConfig()
  if (!config) return null

  return (
    <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-50">
      <div className={`
        w-20 h-20 rounded-full border-2 flex items-center justify-center
        ${config.bgColor} ${config.borderColor} ${config.iconColor}
      `}>
        {config.icon}
      </div>
    </div>
  )
}