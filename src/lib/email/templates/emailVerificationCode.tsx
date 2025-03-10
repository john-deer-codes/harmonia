// /lib/email/templates/emailVerificationCode.tsx
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Link,
  Preview,
  Heading,
  Hr,
} from "@react-email/components";

interface EmailVerificationCodeProps {
  name: string;
  code: string;
  expiresInMinutes: number;
}

export const EmailVerificationCode = ({
  name,
  code,
  expiresInMinutes,
}: EmailVerificationCodeProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://useharmonia.com";

  return (
    <Html>
      <Head />
      <Preview>Your verification code for your account</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Section style={styles.logoSection}>
            <Heading style={styles.logoText}>Harmonia</Heading>
          </Section>

          <Section style={styles.section}>
            <Heading style={styles.heading}>Verify Your Email</Heading>

            <Text style={styles.text}>Hi {name},</Text>

            <Text style={styles.text}>
              Please use the verification code below to complete your email
              verification:
            </Text>

            <Section style={styles.codeSection}>
              <Text style={styles.code}>{code}</Text>
            </Section>

            <Text style={styles.text}>
              This code will expire in {expiresInMinutes} minutes.
            </Text>

            <Text style={styles.text}>
              If you didn't request this code, you can safely ignore this email.
            </Text>

            <Hr style={styles.divider} />

            <Text style={styles.footerText}>
              Need help? Contact our support team at{" "}
              <Link href="mailto:support@useharmonia.com" style={styles.link}>
                support@useharmonia.com
              </Link>
            </Text>
          </Section>

          <Section style={styles.footer}>
            <Text style={styles.footerText}>
              © {new Date().getFullYear()} Harmonia. All rights reserved.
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
  codeSection: {
    margin: "32px 0",
    textAlign: "center" as const,
  },
  code: {
    display: "inline-block",
    padding: "16px 24px",
    backgroundColor: "#f4f7ff",
    borderRadius: "6px",
    border: "1px solid #e0e6f2",
    fontSize: "28px",
    fontFamily: "monospace",
    letterSpacing: "4px",
    fontWeight: "bold",
    color: "#333",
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

export default EmailVerificationCode;
