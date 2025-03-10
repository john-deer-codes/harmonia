// /lib/email/components/EmailComponents.tsx
import React from "react";
import {
  Container,
  Section,
  Text,
  Link,
  Button,
  Heading,
  Hr,
  Img,
} from "@react-email/components";
import { emailStyles } from "../styles/emailStyles";

export const EmailContainer: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <Container style={emailStyles.container}>{children}</Container>;

export const EmailHeader: React.FC<{ appName?: string }> = ({
  appName = "Harmonia",
}) => (
  <Section style={emailStyles.logoSection}>
    <Heading style={emailStyles.logoText}>{appName}</Heading>
  </Section>
);

export const EmailBody: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <Section style={emailStyles.section}>{children}</Section>;

export const EmailFooter: React.FC<{ year?: number }> = ({
  year = new Date().getFullYear(),
}) => {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://useharmonia.com";

  return (
    <Section style={emailStyles.footer}>
      <Text style={emailStyles.footerText}>
        © {year} Harmonia. All rights reserved.
      </Text>
      <Text style={emailStyles.footerText}>
        <Link href={`${baseUrl}/privacy`} style={emailStyles.link}>
          Privacy Policy
        </Link>{" "}
        •{" "}
        <Link href={`${baseUrl}/terms`} style={emailStyles.link}>
          Terms of Service
        </Link>
      </Text>
    </Section>
  );
};

export const EmailHeading: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <Heading style={emailStyles.heading}>{children}</Heading>;

export const EmailText: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <Text style={emailStyles.text}>{children}</Text>;

export const EmailButton: React.FC<{
  href: string;
  children: React.ReactNode;
}> = ({ href, children }) => (
  <Section style={emailStyles.buttonSection}>
    <Button href={href} style={emailStyles.button}>
      {children}
    </Button>
  </Section>
);

export const EmailDivider: React.FC = () => <Hr style={emailStyles.divider} />;

export const EmailContentPreview: React.FC<{
  type: string;
  content: string;
}> = ({ type, content }) => (
  <Section style={emailStyles.contentSection}>
    <Text style={emailStyles.contentTypeLabel}>{type}</Text>
    <Text style={emailStyles.contentPreview}>"{content}"</Text>
  </Section>
);

export const EmailVerificationCodeDisplay: React.FC<{ code: string }> = ({
  code,
}) => (
  <Section style={emailStyles.codeSection}>
    <Text style={emailStyles.code}>{code}</Text>
  </Section>
);

export const EmailProfileImage: React.FC<{
  src: string;
  alt: string;
  width?: string;
  height?: string;
}> = ({ src, alt, width = "60", height = "60" }) => (
  <Section style={emailStyles.profileSection}>
    <Img
      src={src}
      width={width}
      height={height}
      alt={alt}
      style={emailStyles.profileImage}
    />
  </Section>
);

export const EmailStatusBanner: React.FC<{
  status: "approved" | "pending" | "rejected";
  text: string;
}> = ({ status, text }) => {
  let style;

  switch (status) {
    case "approved":
      style = emailStyles.approvedStatus;
      break;
    case "rejected":
    case "pending":
    default:
      style = emailStyles.pendingStatus;
      break;
  }

  return (
    <Section style={emailStyles.statusBanner}>
      <Text style={style}>{text}</Text>
    </Section>
  );
};

export const EmailFeedback: React.FC<{ label: string; text: string }> = ({
  label,
  text,
}) => (
  <Section style={emailStyles.feedbackSection}>
    <Text style={emailStyles.feedbackLabel}>{label}</Text>
    <Text style={emailStyles.feedbackText}>{text}</Text>
  </Section>
);

export const EmailTimeDisplay: React.FC<{ time: string }> = ({ time }) => (
  <Section style={emailStyles.timeSection}>
    <Text style={emailStyles.timeText}>{time}</Text>
  </Section>
);

export const EmailSmallText: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <Text style={emailStyles.smallText}>{children}</Text>;

export const EmailLinkText: React.FC<{ href: string }> = ({ href }) => (
  <Text style={emailStyles.linkText}>{href}</Text>
);

export const EmailSupportFooter: React.FC = () => (
  <Text style={emailStyles.footerText}>
    Need help? Contact our support team at{" "}
    <Link href="mailto:support@useharmonia.com" style={emailStyles.link}>
      support@useharmonia.com
    </Link>
  </Text>
);
