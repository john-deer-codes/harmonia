// /lib/email/templates/teamInvite.tsx
import { Html, Head, Body, Preview } from "@react-email/components";
import {
  EmailContainer,
  EmailHeader,
  EmailBody,
  EmailFooter,
  EmailHeading,
  EmailText,
  EmailButton,
  EmailSmallText,
  EmailLinkText,
  EmailDivider,
  EmailSupportFooter,
} from "../components/EmailComponents";
import { emailStyles } from "../styles/emailStyles";

interface TeamInviteEmailProps {
  inviterName: string;
  teamName: string;
  role: string;
  inviteUrl: string;
  expiresIn: string;
}

export const TeamInviteEmail = ({
  inviterName,
  teamName,
  role,
  inviteUrl,
  expiresIn,
}: TeamInviteEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>Join {teamName} on our platform</Preview>
      <Body style={emailStyles.body}>
        <EmailContainer>
          <EmailHeader />

          <EmailBody>
            <EmailHeading>Team Invitation</EmailHeading>

            <EmailText>
              <strong>{inviterName}</strong> has invited you to join{" "}
              <strong>{teamName}</strong> as a {role}.
            </EmailText>

            <EmailButton href={inviteUrl}>Accept Invitation</EmailButton>

            <EmailText>This invitation will expire in {expiresIn}.</EmailText>

            <EmailDivider />

            <EmailSmallText>
              If the button above doesn't work, copy and paste this link into
              your browser:
            </EmailSmallText>
            <EmailLinkText href={inviteUrl} />

            <EmailSupportFooter />
          </EmailBody>

          <EmailFooter />
        </EmailContainer>
      </Body>
    </Html>
  );
};

export default TeamInviteEmail;
