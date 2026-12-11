// src/components/admin/send-reply-button/SendReplyButton.tsx
'use server'

import { SendReplyButtonClient } from './SendReplyButton.client'

export const SendReplyButton: React.FC = async (props: any) => {
  return (
    <div className="mt-4 p-4 border rounded-md flex flex-col items-center">
      <h4 className="text-lg font-medium mb-2">To activate the button:</h4>
      <h5> 1. Write a reply</h5>
      <h5 className="text-sm text-gray-500 mb-2">2. Save the document</h5>
      <h5 className="text-sm text-gray-500 mb-2">3. Then refresh the page</h5>
      <div className="w-[256px] flex justify-center">
        <SendReplyButtonClient
          email={props?.data?.email}
          replyContent={props?.data?.reply || ''}
          disabled={!props?.data?.reply}
          contactId={props?.data?.id}
        />
      </div>
    </div>
  )
}

export default SendReplyButton
