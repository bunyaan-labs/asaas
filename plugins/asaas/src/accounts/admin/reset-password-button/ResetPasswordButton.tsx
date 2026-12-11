import React from 'react'
import { ResetPasswordButtonClient } from './ResetPasswordButton.client'

export const ResetPasswordButton: React.FC<any> = (props) => {
  const userId = props?.data?.id
  const email = props?.data?.email
  const phoneNumber = props?.data?.phoneNumber
  const name = props?.data?.name
  const mustResetPassword = props?.data?.mustResetPassword

  return (
    <div className="field-type ui">
      <ResetPasswordButtonClient
        userId={userId ? String(userId) : undefined}
        email={email}
        phoneNumber={phoneNumber}
        name={name}
        mustResetPassword={Boolean(mustResetPassword)}
      />
    </div>
  )
}

export default ResetPasswordButton
