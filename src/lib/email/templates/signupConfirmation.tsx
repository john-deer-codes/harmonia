// /lib/email/templates/signupConfirmation.tsx
import { Html, Head, Body, Preview } from "@react-email/components";
import {
  EmailContainer,
  EmailHeader,
  EmailBody,
  EmailFooter,
  EmailHeading,
  EmailText,
  EmailProfileImage,
  EmailButton,
  EmailDivider,
  EmailSupportFooter,
} from "../components/EmailComponents";
import { emailStyles } from "../styles/emailStyles";

interface SignupConfirmationEmailProps {
  name: string;
  profileUrl?: string;
}

export const SignupConfirmationEmail = ({
  name,
  profileUrl,
}: SignupConfirmationEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://useharmonia.com";

  return (
    <Html>
      <Head />
      <Preview>Welcome to our platform! Your account is ready.</Preview>
      <Body style={emailStyles.body}>
        <EmailContainer>
          <EmailHeader />

          <EmailBody>
            <EmailHeading>Welcome, {name}!</EmailHeading>

            {profileUrl && (
              <EmailProfileImage src={profileUrl} alt={`${name}'s profile`} />
            )}

            <EmailText>
              Thank you for creating an account with us. Your account is now
              ready to use, and you can start creating and scheduling your
              content immediately.
            </EmailText>

            <EmailButton href={`${baseUrl}/dashboard`}>
              Go to Dashboard
            </EmailButton>

            <EmailText>
              If you have any questions or need assistance, please don't
              hesitate to reach out to our support team.
            </EmailText>

            <EmailText>
              Happy tweeting!
              <br />
              The Team
            </EmailText>

            <EmailDivider />

            <EmailSupportFooter />
          </EmailBody>

          <EmailFooter />
        </EmailContainer>
      </Body>
    </Html>
  );
};

export default SignupConfirmationEmail;
