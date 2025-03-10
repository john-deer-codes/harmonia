// /lib/email/templates/scheduledContentNotification.tsx
import { Html, Head, Body, Preview } from "@react-email/components";
import {
  EmailContainer,
  EmailHeader,
  EmailBody,
  EmailFooter,
  EmailHeading,
  EmailText,
  EmailButton,
  EmailTimeDisplay,
  EmailContentPreview,
  EmailDivider,
  EmailSupportFooter,
} from "../components/EmailComponents";
import { emailStyles } from "../styles/emailStyles";

interface ScheduledContentNotificationProps {
  name: string;
  contentType: "tweet" | "thread";
  scheduledTime: string;
  previewText: string;
  contentUrl?: string;
}

export const ScheduledContentNotification = ({
  name,
  contentType,
  scheduledTime,
  previewText,
  contentUrl,
}: ScheduledContentNotificationProps) => {
  const contentTypeFormatted = contentType === "tweet" ? "Tweet" : "Thread";

  // Format date nicely
  const formattedDate = new Date(scheduledTime).toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return (
    <Html>
      <Head />
      <Preview>
        Your {contentTypeFormatted.toLowerCase()} has been scheduled to publish
        on {formattedDate}
      </Preview>
      <Body style={emailStyles.body}>
        <EmailContainer>
          <EmailHeader />

          <EmailBody>
            <EmailHeading>{contentTypeFormatted} Scheduled</EmailHeading>

            <EmailText>Hi {name},</EmailText>

            <EmailText>
              Your {contentTypeFormatted.toLowerCase()} has been scheduled to be
              published on:
            </EmailText>

            <EmailTimeDisplay time={formattedDate} />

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
              You can review and edit this content any time before it's
              published.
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

export default ScheduledContentNotification;
