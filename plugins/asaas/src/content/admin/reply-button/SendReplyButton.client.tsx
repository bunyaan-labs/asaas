'use client'

// src/components/admin/send-reply-button/SendReplyButtonClient.tsx
import { useState } from 'react'
import { Button, toast } from '@payloadcms/ui'
import { updateContactAfterReply } from '@bunyaan/payload-marketing/actions'

interface SendReplyButtonClientProps {
  email: string
  replyContent: string
  disabled?: boolean
  contactId: string
}

export const SendReplyButtonClient: React.FC<SendReplyButtonClientProps> = ({
  email,
  replyContent,
  disabled,
  contactId,
}) => {
  const [isLoading, setIsLoading] = useState(false)

  const handleSendReply = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()

    if (!email || !replyContent) {
      toast.error('Please enter email and reply content')
      return
    }

    setIsLoading(true)

    try {
      await updateContactAfterReply(contactId, email, replyContent)

      toast.success('Reply sent successfully')
    } catch (error) {
      console.error('Error sending reply:', error)
      toast.error('Error sending reply')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button onClick={handleSendReply} disabled={isLoading || disabled} className="w-full ">
      {isLoading ? 'Sending Reply...' : 'Send Reply'}
    </Button>
  )
}
