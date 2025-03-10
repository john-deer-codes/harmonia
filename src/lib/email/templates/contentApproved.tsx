// /lib/email/templates/contentApproved.tsx
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Link,
  Preview,
  Button,
  Heading,
  Hr,
} from "@react-email/components";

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
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://yourdomain.com";
  const contentTypeFormatted = contentType === "tweet" ? "Tweet" : "Thread";

  return (
    <Html>
      <Head />
      <Preview>
        Your {contentTypeFormatted.toLowerCase()} has been approved
      </Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Section style={styles.logoSection}>
            <Heading style={styles.logoText}>Your App</Heading>
          </Section>

          <Section style={styles.section}>
            <Heading style={styles.heading}>Content Approved</Heading>

            <Text style={styles.text}>Hi {name},</Text>

            <Text style={styles.text}>
              Good news! <strong>{approverName}</strong> has approved your{" "}
              {contentTypeFormatted.toLowerCase()}
              for the <strong>{teamName}</strong> team.
            </Text>

            <Section style={styles.statusBanner}>
              <Text style={styles.statusText}>✅ Approved</Text>
            </Section>

            <Section style={styles.contentSection}>
              <Text style={styles.contentTypeLabel}>
                {contentTypeFormatted}
              </Text>
              <Text style={styles.contentPreview}>"{previewText}"</Text>
            </Section>

            {contentUrl && (
              <Section style={styles.buttonSection}>
                <Button href={contentUrl} style={styles.button}>
                  View {contentTypeFormatted}
                </Button>
              </Section>
            )}

            <Text style={styles.text}>
              You can now proceed with scheduling this content for publication.
            </Text>

            <Hr style={styles.divider} />

            <Text style={styles.footerText}>
              Need help? Contact our support team at{" "}
              <Link href="mailto:support@yourdomain.com" style={styles.link}>
                support@yourdomain.com
              </Link>
            </Text>
          </Section>

          <Section style={styles.footer}>
            <Text style={styles.footerText}>
              © {new Date().getFullYear()} Your App. All rights reserved.
            </Text>
            <Text style={styles.footerText}>
              <Link href={`${baseUrl}/privacy`} style={styles.link}>
                Privacy Policy
              </Link>{" "}
              •{" "}
              <Link href={`${baseUrl}/terms`} style={styles.link}>
                Terms of Service
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
};

// Styles
const styles = {
  body: {
    backgroundColor: "#f6f9fc",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    padding: "20px 0",
  },
  container: {
    margin: "0 auto",
    backgroundColor: "#ffffff",
    borderRadius: "8px",
    maxWidth: "600px",
    border: "1px solid #e0e0e0",
  },
  logoSection: {
    padding: "20px 0",
    borderBottom: "1px solid #e0e0e0",
    textAlign: "center" as const,
  },
  logoText: {
    fontSize: "24px",
    fontWeight: "bold",
    color: "#333",
    margin: "0",
  },
  section: {
    padding: "40px 48px",
  },
  heading: {
    fontSize: "24px",
    fontWeight: "bold",
    color: "#333",
    margin: "0 0 20px",
  },
  text: {
    fontSize: "16px",
    lineHeight: "26px",
    color: "#444",
    margin: "16px 0",
  },
  statusBanner: {
    margin: "24px 0",
    textAlign: "center" as const,
  },
  statusText: {
    backgroundColor: "#e6f7ee",
    color: "#0d8050",
    fontWeight: "bold",
    padding: "12px 24px",
    borderRadius: "6px",
    fontSize: "16px",
    display: "inline-block",
  },
  contentSection: {
    margin: "24px 0",
    padding: "16px",
    backgroundColor: "#f8f8f8",
    borderRadius: "8px",
    border: "1px solid #e0e0e0",
  },
  contentTypeLabel: {
    fontSize: "14px",
    fontWeight: "bold",
    color: "#666",
    margin: "0 0 8px",
    textTransform: "uppercase" as const,
  },
  contentPreview: {
    fontSize: "16px",
    lineHeight: "24px",
    color: "#333",
    margin: "0",
    fontStyle: "italic",
  },
  buttonSection: {
    textAlign: "center" as const,
    margin: "32px 0",
  },
  button: {
    backgroundColor: "#1d9bf0", // Twitter blue
    borderRadius: "4px",
    color: "#ffffff",
    fontWeight: "bold",
    padding: "12px 20px",
    textDecoration: "none",
    textAlign: "center" as const,
    display: "inline-block",
    fontSize: "16px",
  },
  divider: {
    borderColor: "#e0e0e0",
    margin: "32px 0 24px",
  },
  link: {
    color: "#1d9bf0",
    textDecoration: "underline",
  },
  footer: {
    backgroundColor: "#f9f9f9",
    padding: "24px 48px",
    textAlign: "center" as const,
    borderTop: "1px solid #e0e0e0",
    borderBottomLeftRadius: "8px",
    borderBottomRightRadius: "8px",
  },
  footerText: {
    fontSize: "14px",
    color: "#666",
    margin: "8px 0",
  },
};

export default ContentApprovedEmail;
