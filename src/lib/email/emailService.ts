// /lib/email/emailService.ts
import { Resend } from "resend";
import { TeamInviteEmail } from "./templates/teamInvite";
import { SignupConfirmationEmail } from "./templates/signupConfirmation";
import { EmailVerificationCode } from "./templates/emailVerificationCode";
import { PasswordResetEmail } from "./templates/passwordReset";
import { ScheduledContentNotification } from "./templates/scheduledContentNotification";
import { ContentApprovalRequestEmail } from "./templates/contentApprovalRequest";
import { ContentApprovedEmail } from "./templates/contentApproved";
import { ContentRejectedEmail } from "./templates/contentRejected";
import { render } from "@react-email/render";
import { logError } from "../../utils/logger";

// Singleton pattern - create a single instance when needed
let resendInstance: Resend | null = null;

// Get or initialize the Resend client
const getResendClient = (): Resend => {
  if (!resendInstance) {
    if (!process.env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY environment variable is not set");
    }
    resendInstance = new Resend(process.env.RESEND_API_KEY);
  }
  return resendInstance;
};

// Default sender details
const DEFAULT_FROM =
  process.env.EMAIL_FROM || "Harmonia <no-reply@support.useharmonia.com>";
const DEFAULT_REPLY_TO =
  process.env.EMAIL_REPLY_TO || "support@useharmonia.com";

/**
 * Helper function to render React Email templates to HTML string
 */
async function renderEmail(template: React.ReactElement): Promise<string> {
  try {
    return await render(template);
  } catch (error) {
    console.error("Error rendering email template:", error);
    throw error;
  }
}

/**
 * Email service for sending transactional emails in the application
 */
export class EmailService {
  /**
   * Send a team invitation email
   */
  static async sendTeamInvite({
    email,
    inviterName,
    teamName,
    role,
    inviteUrl,
    expiresIn,
  }: {
    email: string;
    inviterName: string;
    teamName: string;
    role: string;
    inviteUrl: string;
    expiresIn: string;
  }) {
    try {
      // Render email template to HTML
      const html = await renderEmail(
        TeamInviteEmail({
          inviterName,
          teamName,
          role,
          inviteUrl,
          expiresIn,
        })
      );

      // Send email using the singleton pattern
      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: `Join ${teamName} on Harmonia`,
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send team invite email");
      throw error;
    }
  }

  /**
   * Send a signup confirmation email
   */
  static async sendSignupConfirmation({
    email,
    name,
    profileUrl,
  }: {
    email: string;
    name: string;
    profileUrl?: string;
  }) {
    try {
      const html = await renderEmail(
        SignupConfirmationEmail({
          name,
          profileUrl,
        })
      );

      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: "Welcome to our platform!",
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send signup confirmation email");
      throw error;
    }
  }

  /**
   * Send an email verification code
   */
  static async sendVerificationCode({
    email,
    name,
    code,
    expiresInMinutes = 15,
  }: {
    email: string;
    name: string;
    code: string;
    expiresInMinutes?: number;
  }) {
    try {
      const html = await renderEmail(
        EmailVerificationCode({
          name,
          code,
          expiresInMinutes,
        })
      );

      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: "Verify your email address",
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send email verification code");
      throw error;
    }
  }

  /**
   * Send a password reset email
   */
  static async sendPasswordReset({
    email,
    name,
    resetUrl,
    expiresInMinutes = 30,
  }: {
    email: string;
    name: string;
    resetUrl: string;
    expiresInMinutes?: number;
  }) {
    try {
      const html = await renderEmail(
        PasswordResetEmail({
          name,
          resetUrl,
          expiresInMinutes,
        })
      );

      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: "Reset your password",
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send password reset email");
      throw error;
    }
  }

  /**
   * Send a notification for scheduled content
   */
  static async sendScheduledContentNotification({
    email,
    name,
    contentType,
    scheduledTime,
    previewText,
    contentUrl,
  }: {
    email: string;
    name: string;
    contentType: "tweet" | "thread";
    scheduledTime: string;
    previewText: string;
    contentUrl?: string;
  }) {
    try {
      const html = await renderEmail(
        ScheduledContentNotification({
          name,
          contentType,
          scheduledTime,
          previewText,
          contentUrl,
        })
      );

      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: `Your ${
          contentType === "tweet" ? "tweet" : "thread"
        } has been scheduled`,
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send scheduled content notification");
      throw error;
    }
  }

  /**
   * Send a content approval request notification
   */
  static async sendContentApprovalRequest({
    email,
    name,
    requesterName,
    contentType,
    teamName,
    previewText,
    approvalUrl,
  }: {
    email: string;
    name: string;
    requesterName: string;
    contentType: "tweet" | "thread";
    teamName: string;
    previewText: string;
    approvalUrl: string;
  }) {
    try {
      const html = await renderEmail(
        ContentApprovalRequestEmail({
          name,
          requesterName,
          contentType,
          teamName,
          previewText,
          approvalUrl,
        })
      );

      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: `Content approval request for ${teamName}`,
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send content approval request email");
      throw error;
    }
  }

  /**
   * Send a notification that content was approved
   */
  static async sendContentApproved({
    email,
    name,
    approverName,
    contentType,
    teamName,
    previewText,
    contentUrl,
  }: {
    email: string;
    name: string;
    approverName: string;
    contentType: "tweet" | "thread";
    teamName: string;
    previewText: string;
    contentUrl?: string;
  }) {
    try {
      const html = await renderEmail(
        ContentApprovedEmail({
          name,
          approverName,
          contentType,
          teamName,
          previewText,
          contentUrl,
        })
      );

      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: `Your ${
          contentType === "tweet" ? "tweet" : "thread"
        } has been approved`,
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send content approved email");
      throw error;
    }
  }

  /**
   * Send a notification that content was rejected
   */
  static async sendContentRejected({
    email,
    name,
    rejectorName,
    contentType,
    teamName,
    previewText,
    rejectionReason,
    contentUrl,
  }: {
    email: string;
    name: string;
    rejectorName: string;
    contentType: "tweet" | "thread";
    teamName: string;
    previewText: string;
    rejectionReason: string;
    contentUrl?: string;
  }) {
    try {
      const html = await renderEmail(
        ContentRejectedEmail({
          name,
          rejectorName,
          contentType,
          teamName,
          previewText,
          rejectionReason,
          contentUrl,
        })
      );

      const { data, error } = await getResendClient().emails.send({
        from: DEFAULT_FROM,
        to: email,
        subject: `Your ${
          contentType === "tweet" ? "tweet" : "thread"
        } was not approved`,
        html,
        replyTo: DEFAULT_REPLY_TO,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      logError(error, "Failed to send content rejected email");
      throw error;
    }
  }

  /**
   * Send a custom email with dynamic template
   */
  static async sendCustomEmail({
    email,
    subject,
    template,
    data,
  }: {
    email: string;
    subject: string;
    template: React.ReactElement;
    data?: Record<string, any>;
  }) {
    try {
      const html = await renderEmail(template);

      const { data: responseData, error } = await getResendClient().emails.send(
        {
          from: DEFAULT_FROM,
          to: email,
          subject,
          html,
          replyTo: DEFAULT_REPLY_TO,
        }
      );

      if (error) {
        throw error;
      }

      return responseData;
    } catch (error) {
      logError(error, "Failed to send custom email");
      throw error;
    }
  }
}
