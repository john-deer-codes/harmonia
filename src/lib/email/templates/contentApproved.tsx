// /lib/email/templates/contentApproved.tsx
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
  EmailStatusBanner,
  EmailDivider,
  EmailSupportFooter,
} from "../components/EmailComponents";
import { emailStyles } from "../styles/emailStyles";

interface ContentApprovedEmailProps {
  name: string;
  approverName: string;
  contentType: "tweet" | "thread";
  teamName: string;
  previewText: string;
  contentUrl?: string;
}

export const ContentApprovedEmail = ({
  name,
  approverName,
  contentType,
  teamName,
  previewText,
  contentUrl,
}: ContentApprovedEmailProps) => {
  const contentTypeFormatted = contentType === "tweet" ? "Tweet" : "Thread";

  return (
    <Html>
      <Head />
      <Preview>
        Your {contentTypeFormatted.toLowerCase()} has been approved
      </Preview>
      <Body style={emailStyles.body}>
        <EmailContainer>
          <EmailHeader />

          <EmailBody>
            <EmailHeading>Content Approved</EmailHeading>

            <EmailText>Hi {name},</EmailText>

            <EmailText>
              Good news! <strong>{approverName}</strong> has approved your{" "}
              {contentTypeFormatted.toLowerCase()}
              for the <strong>{teamName}</strong> team.
            </EmailText>

            <EmailStatusBanner status="approved" text="✅ Approved" />

            <EmailContentPreview
              type={contentTypeFormatted}
              content={previewText}
            />

            {contentUrl && (
              <EmailButton href={contentUrl}>
                View {contentTypeFormatted}
              </EmailButton>
            )}

            <EmailText>
              You can now proceed with scheduling this content for publication.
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

export default ContentApprovedEmail;
