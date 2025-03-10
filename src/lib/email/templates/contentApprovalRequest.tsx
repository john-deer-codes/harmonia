// /lib/email/templates/contentApprovalRequest.tsx
import { Html, Head, Body, Preview } from "@react-email/components";
import {
  EmailContainer,
  EmailHeader,
  EmailBody,
  EmailFooter,
  EmailHeading,
  EmailText,
  EmailButton,
  EmailContentPreview,
  EmailDivider,
  EmailSmallText,
  EmailLinkText,
  EmailSupportFooter,
} from "../components/EmailComponents";
import { emailStyles } from "../styles/emailStyles";

interface ContentApprovalRequestEmailProps {
  name: string;
  requesterName: string;
  contentType: "tweet" | "thread";
  teamName: string;
  previewText: string;
  approvalUrl: string;
}

export const ContentApprovalRequestEmail = ({
  name,
  requesterName,
  contentType,
  teamName,
  previewText,
  approvalUrl,
}: ContentApprovalRequestEmailProps) => {
  const contentTypeFormatted = contentType === "tweet" ? "Tweet" : "Thread";

  return (
    <Html>
      <Head />
      <Preview>
        {requesterName} has requested your approval for a{" "}
        {contentTypeFormatted.toLowerCase()} in {teamName}
      </Preview>
      <Body style={emailStyles.body}>
        <EmailContainer>
          <EmailHeader />

          <EmailBody>
            <EmailHeading>Content Approval Required</EmailHeading>

            <EmailText>Hi {name},</EmailText>

            <EmailText>
              <strong>{requesterName}</strong> has requested your approval for a{" "}
              {contentTypeFormatted.toLowerCase()}
              in the <strong>{teamName}</strong> team.
            </EmailText>

            <EmailContentPreview
              type={contentTypeFormatted}
              content={previewText}
            />

            <EmailButton href={approvalUrl}>Review Content</EmailButton>

            <EmailText>
              Please review this content at your earliest convenience to ensure
              it aligns with your team's guidelines and standards.
            </EmailText>

            <EmailDivider />

            <EmailSmallText>
              If the button above doesn't work, copy and paste this link into
              your browser:
            </EmailSmallText>
            <EmailLinkText href={approvalUrl} />

            <EmailSupportFooter />
          </EmailBody>

          <EmailFooter />
        </EmailContainer>
      </Body>
    </Html>
  );
};

export default ContentApprovalRequestEmail;
