// /lib/email/templates/passwordReset.tsx
import { Html, Head, Body, Preview } from "@react-email/components";
import {
  EmailContainer,
  EmailHeader,
  EmailBody,
  EmailFooter,
  EmailHeading,
  EmailText,
  EmailButton,
  EmailDivider,
  EmailSmallText,
  EmailLinkText,
  EmailSupportFooter,
} from "../components/EmailComponents";
import { emailStyles } from "../styles/emailStyles";

interface PasswordResetEmailProps {
  name: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export const PasswordResetEmail = ({
  name,
  resetUrl,
  expiresInMinutes,
}: PasswordResetEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>Reset your password</Preview>
      <Body style={emailStyles.body}>
        <EmailContainer>
          <EmailHeader />

          <EmailBody>
            <EmailHeading>Password Reset</EmailHeading>

            <EmailText>Hi {name},</EmailText>

            <EmailText>
              We received a request to reset your password. Use the button below
              to set a new password:
            </EmailText>

            <EmailButton href={resetUrl}>Reset Password</EmailButton>

            <EmailText>
              This password reset link is only valid for the next{" "}
              {expiresInMinutes} minutes.
            </EmailText>

            <EmailText>
              If you didn't request a password reset, you can safely ignore this
              email.
            </EmailText>

            <EmailDivider />

            <EmailSmallText>
              If the button above doesn't work, copy and paste this link into
              your browser:
            </EmailSmallText>
            <EmailLinkText href={resetUrl} />

            <EmailSupportFooter />
          </EmailBody>

          <EmailFooter />
        </EmailContainer>
      </Body>
    </Html>
  );
};

export default PasswordResetEmail;
