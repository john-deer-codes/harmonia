// /lib/email/templates/contentRejected.tsx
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
  EmailFeedback,
  EmailDivider,
  EmailSupportFooter,
} from "../components/EmailComponents";
import { emailStyles } from "../styles/emailStyles";

interface ContentRejectedEmailProps {
  name: string;
  rejectorName: string;
  contentType: "tweet" | "thread";
  teamName: string;
  previewText: string;
  rejectionReason: string;
  contentUrl?: string;
}

export const ContentRejectedEmail = ({
  name,
  rejectorName,
  contentType,
  teamName,
  previewText,
  rejectionReason,
  contentUrl,
}: ContentRejectedEmailProps) => {
  const contentTypeFormatted = contentType === "tweet" ? "Tweet" : "Thread";

  return (
    <Html>
      <Head />
      <Preview>
        Your {contentTypeFormatted.toLowerCase()} requires revisions
      </Preview>
      <Body style={emailStyles.body}>
        <EmailContainer>
          <EmailHeader />

          <EmailBody>
            <EmailHeading>Content Revision Needed</EmailHeading>

            <EmailText>Hi {name},</EmailText>

            <EmailText>
              <strong>{rejectorName}</strong> has reviewed your{" "}
              {contentTypeFormatted.toLowerCase()} for the
              <strong> {teamName}</strong> team and it requires some revisions
              before it can be approved.
            </EmailText>

            <EmailStatusBanner status="pending" text="⚠️ Revision Required" />

            <EmailContentPreview
              type={contentTypeFormatted}
              content={previewText}
            />

            <EmailFeedback label="Feedback" text={rejectionReason} />

            {contentUrl && (
              <EmailButton href={contentUrl}>Review & Edit</EmailButton>
            )}

            <EmailText>
              Please review the feedback, make the necessary changes, and
              resubmit for approval.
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

export default ContentRejectedEmail;
