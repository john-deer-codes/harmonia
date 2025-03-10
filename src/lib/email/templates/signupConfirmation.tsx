// /lib/email/templates/signupConfirmation.tsx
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
  Img,
} from "@react-email/components";

interface SignupConfirmationEmailProps {
  name: string;
  profileUrl?: string;
}

export const SignupConfirmationEmail = ({
  name,
  profileUrl,
}: SignupConfirmationEmailProps) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://yourdomain.com";

  return (
    <Html>
      <Head />
      <Preview>Welcome to our platform! Your account is ready.</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Section style={styles.logoSection}>
            {/* Replace with your own logo */}
            <Heading style={styles.logoText}>Your App</Heading>
          </Section>

          <Section style={styles.section}>
            <Heading style={styles.heading}>Welcome, {name}!</Heading>

            {profileUrl && (
              <Section style={styles.profileSection}>
                <Img
                  src={profileUrl}
                  width="60"
                  height="60"
                  alt={`${name}'s profile`}
                  style={styles.profileImage}
                />
              </Section>
            )}

            <Text style={styles.text}>
              Thank you for creating an account with us. Your account is now
              ready to use, and you can start creating and scheduling your
              content immediately.
            </Text>

            <Section style={styles.buttonSection}>
              <Button href={`${baseUrl}/dashboard`} style={styles.button}>
                Go to Dashboard
              </Button>
            </Section>

            <Text style={styles.text}>
              If you have any questions or need assistance, please don't
              hesitate to reach out to our support team.
            </Text>

            <Text style={styles.text}>
              Happy tweeting!
              <br />
              The Team
            </Text>

            <Text style={styles.footerText}>
              If you did not create this account, please contact us immediately
              at{" "}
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
  profileSection: {
    textAlign: "center" as const,
    margin: "20px 0",
  },
  profileImage: {
    borderRadius: "50%",
    border: "3px solid #f2f2f2",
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

export default SignupConfirmationEmail;
