import {
  BillingInterval,
  PrismaClient,
  SubscriptionStatus,
  TransactionCategory,
  TransactionDirection,
  TransactionPriority,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

// Type definitions for payment operations
interface CreateSubscriptionParams {
  userId: string;
  planId: string;
  paymentMethodId: string;
  promoCode?: string;
  trialDays?: number;
}

interface ProcessBillingParams {
  subscriptionId: string;
  amount: number;
  currency: string;
  description: string;
  retryOnFailure?: boolean;
}

interface CreateTransactionParams {
  userId: string;
  type: TransactionType;
  direction: TransactionDirection;
  grossAmount: number;
  platformFee?: number;
  processingFee?: number;
  sourceId?: string;
  sourceType?: string;
  scheduledFor?: Date;
  paymentMethodId?: string;
  description: string;
  metadata?: Record<string, any>;
}

interface AggregationPeriod {
  year: number;
  month: number;
  userId?: string;
  teamId?: string;
}

interface TransactionProcessingResult {
  success: boolean;
  transactionId?: string;
  processingFee?: number;
  error?: string;
  externalTxId?: string;
}

export class PaymentService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

//   //==============================================================================
//   // SUBSCRIPTION BILLING OPERATIONS
//   //==============================================================================

//   /**
//    * Creates a new subscription with proper billing setup
//    * CRITICAL: This handles money collection - must be atomic
//    */
//   async createSubscription(params: CreateSubscriptionParams) {
//     const { userId, planId, paymentMethodId, promoCode, trialDays } = params;

//     // Start transaction to ensure atomicity
//     return await this.prisma.$transaction(async (tx) => {
//       // 1. Verify plan exists and is active
//       const plan = await tx.subscription_plans.findFirst({
//         where: { id: planId, isActive: true },
//       });
//       if (!plan) {
//         throw new Error(`Invalid or inactive plan: ${planId}`);
//       }

//       // 2. Verify payment method exists and can make payments
//       const paymentMethod = await tx.payment_methods.findFirst({
//         where: {
//           id: paymentMethodId,
//           userId,
//           isActive: true,
//           canMakePayments: true,
//         },
//       });
//       if (!paymentMethod) {
//         throw new Error(`Invalid payment method: ${paymentMethodId}`);
//       }

//       // 3. Check for existing active subscription
//       const existingSubscription = await tx.subscriptions.findFirst({
//         where: {
//           userId,
//           status: { in: ["active", "trialing", "past_due"] },
//         },
//       });
//       if (existingSubscription) {
//         throw new Error(
//           `User already has an active subscription: ${existingSubscription.id}`
//         );
//       }

//       // 4. Calculate subscription details
//       const now = new Date();
//       const trialEnd = trialDays
//         ? new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000)
//         : null;
//       const billingStart = trialEnd || now;

//       // For monthly billing, next billing is 1 month from start
//       const nextBilling = new Date(billingStart);
//       nextBilling.setMonth(nextBilling.getMonth() + 1);

//       // 5. Apply promo code if provided
//       let finalAmount = plan.monthlyPrice;
//       let discountPercent: number | null = null;
//       let discountAmount: number | null = null;
//       let discountEndsAt: Date | null = null;

//       if (promoCode) {
//         const promo = await tx.promo_codes.findFirst({
//           where: {
//             code: promoCode,
//             isActive: true,
//             OR: [{ validFrom: null }, { validFrom: { lte: now } }],
//             AND: [
//               {
//                 OR: [{ validUntil: null }, { validUntil: { gte: now } }],
//               },
//             ],
//           },
//         });

//         if (promo) {
//           // Check usage limits
//           if (promo.maxUses && promo.currentUses >= promo.maxUses) {
//             throw new Error(`Promo code usage limit exceeded`);
//           }

//           // Apply discount
//           if (promo.discountType === "percentage") {
//             discountPercent = promo.discountValue;
//             finalAmount = plan.monthlyPrice * (1 - promo.discountValue / 100);
//           } else if (promo.discountType === "fixed_amount") {
//             discountAmount = promo.discountValue;
//             finalAmount = Math.max(0, plan.monthlyPrice - promo.discountValue);
//           }

//           // Set discount end date if applicable
//           if (promo.validUntil) {
//             discountEndsAt = promo.validUntil;
//           }

//           // Update promo usage
//           await tx.promo_codes.update({
//             where: { id: promo.id },
//             data: { currentUses: { increment: 1 } },
//           });
//         }
//       }

//       // 6. Create subscription record
//       const subscription = await tx.subscriptions.create({
//         data: {
//           id: uuidv4(),
//           userId,
//           planId,
//           planName: plan.name,
//           planType: plan.slug as any, // Cast to enum
//           billingInterval: "monthly" as BillingInterval,
//           amount: finalAmount,
//           currency: plan.currency,
//           currentPeriodStart: billingStart,
//           currentPeriodEnd: nextBilling,
//           nextBillingDate: trialEnd ? nextBilling : now, // Bill immediately if no trial
//           status: trialEnd
//             ? ("trialing" as SubscriptionStatus)
//             : ("active" as SubscriptionStatus),
//           trialEndsAt: trialEnd,
//           defaultPaymentMethodId: paymentMethodId,
//           promoCode,
//           discountPercent,
//           discountAmount,
//           discountEndsAt,
//           features: plan.features ?? undefined,
//           limits: plan.limits ?? undefined,
//         },
//       });

//       // 7. Create initial billing transaction if no trial
//       if (!trialEnd && finalAmount > 0) {
//         await this.createTransaction({
//           userId,
//           type: "subscription_fee" as TransactionType,
//           direction: "inbound" as TransactionDirection,
//           grossAmount: finalAmount,
//           sourceId: subscription.id,
//           sourceType: "subscription",
//           scheduledFor: now,
//           paymentMethodId,
//           description: `${plan.name} subscription - ${now.toISOString().slice(0, 7)}`,
//         });
//       }

//       return subscription;
//     });
//   }

//   /**
//    * Processes subscription billing for a specific subscription
//    * CRITICAL: Handles actual money collection
//    */
//   async processSubscriptionBilling(params: ProcessBillingParams) {
//     const {
//       subscriptionId,
//       amount,
//       currency,
//       description,
//       retryOnFailure = true,
//     } = params;

//     return await this.prisma.$transaction(async (tx) => {
//       // 1. Get subscription with payment method
//       const subscription = await tx.subscriptions.findUnique({
//         where: { id: subscriptionId },
//         include: {
//           defaultPaymentMethod: true,
//           user: true,
//         },
//       });

//       if (!subscription) {
//         throw new Error(`Subscription not found: ${subscriptionId}`);
//       }

//       if (!subscription.defaultPaymentMethod) {
//         throw new Error(
//           `No payment method for subscription: ${subscriptionId}`
//         );
//       }

//       // 2. Create billing transaction
//       const transaction = await this.createTransaction({
//         userId: subscription.userId,
//         type: "subscription_fee" as TransactionType,
//         direction: "inbound" as TransactionDirection,
//         grossAmount: amount,
//         sourceId: subscriptionId,
//         sourceType: "subscription",
//         paymentMethodId: subscription.defaultPaymentMethodId!,
//         description,
//         metadata: { currency, billingPeriod: subscription.currentPeriodStart },
//       });

//       // 3. Attempt to process payment
//       // NOTE: This is where you'd integrate with actual payment processors
//       // For now, we'll simulate the payment processing
//       try {
//         // TODO: Integrate with Stripe/PayPal/etc here
//         const paymentResult = await this.processPaymentWithProvider(
//           subscription.defaultPaymentMethod,
//           amount,
//           currency,
//           transaction.id
//         );

//         if (paymentResult.success) {
//           // 4a. Payment successful - update transaction and subscription
//           await tx.transactions.update({
//             where: { id: transaction.id },
//             data: {
//               status: "completed" as TransactionStatus,
//               completedAt: new Date(),
//               externalTxId: paymentResult.transactionId,
//               netAmount: amount - (paymentResult.processingFee || 0),
//               processingFee: paymentResult.processingFee || 0,
//             },
//           });

//           // Update subscription billing dates
//           const nextBillingDate = new Date(
//             subscription.nextBillingDate || new Date()
//           );
//           nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);

//           await tx.subscriptions.update({
//             where: { id: subscriptionId },
//             data: {
//               status: "active" as SubscriptionStatus,
//               currentPeriodStart: subscription.nextBillingDate ?? undefined,
//               currentPeriodEnd: nextBillingDate,
//               nextBillingDate: nextBillingDate,
//               lastPaymentDate: new Date(),
//               lastPaymentAmount: amount,
//               failedPaymentCount: 0,
//             },
//           });

//           return { success: true, transactionId: transaction.id };
//         } else {
//           // 4b. Payment failed
//           await tx.transactions.update({
//             where: { id: transaction.id },
//             data: {
//               status: "failed" as TransactionStatus,
//               failureReason: paymentResult.error,
//               retryCount: retryOnFailure ? 1 : 0,
//               nextRetryAt: retryOnFailure
//                 ? new Date(Date.now() + 24 * 60 * 60 * 1000)
//                 : null, // Retry in 24h
//             },
//           });

//           // Update subscription status
//           const newFailedCount = subscription.failedPaymentCount + 1;
//           const newStatus =
//             newFailedCount >= 3
//               ? ("unpaid" as SubscriptionStatus)
//               : ("past_due" as SubscriptionStatus);

//           await tx.subscriptions.update({
//             where: { id: subscriptionId },
//             data: {
//               status: newStatus,
//               failedPaymentCount: newFailedCount,
//             },
//           });

//           return {
//             success: false,
//             error: paymentResult.error,
//             transactionId: transaction.id,
//           };
//         }
//       } catch (error) {
//         // 5. Handle processing errors
//         await tx.transactions.update({
//           where: { id: transaction.id },
//           data: {
//             status: "failed" as TransactionStatus,
//             failureReason:
//               error instanceof Error ? error.message : "Unknown error",
//           },
//         });

//         throw error;
//       }
//     });
//   }

//   /**
//    * Processes all due subscription billings
//    * Called by scheduled job (cron)
//    */
//   async processDueSubscriptions(limitCount: number = 100) {
//     const now = new Date();

//     // Get subscriptions due for billing
//     const dueSubscriptions = await this.prisma.subscriptions.findMany({
//       where: {
//         status: { in: ["active", "trialing"] },
//         nextBillingDate: { lte: now },
//       },
//       include: { defaultPaymentMethod: true },
//       take: limitCount,
//       orderBy: { nextBillingDate: "asc" },
//     });

//     const results = [];

//     for (const subscription of dueSubscriptions) {
//       try {
//         const result = await this.processSubscriptionBilling({
//           subscriptionId: subscription.id,
//           amount: subscription.amount,
//           currency: subscription.currency,
//           description: `${subscription.planName} subscription - ${now.toISOString().slice(0, 7)}`,
//         });
//         results.push({ subscriptionId: subscription.id, ...result });
//       } catch (error) {
//         console.error(
//           `Failed to process subscription ${subscription.id}:`,
//           error
//         );
//         results.push({
//           subscriptionId: subscription.id,
//           success: false,
//           error: error instanceof Error ? error.message : "Unknown error",
//         });
//       }
//     }

//     return results;
//   }

//   //==============================================================================
//   // TRANSACTION MANAGEMENT
//   //==============================================================================

//   /**
//    * Creates a new transaction record
//    * CRITICAL: All money movements must go through this
//    */
//   async createTransaction(params: CreateTransactionParams) {
//     const {
//       userId,
//       type,
//       direction,
//       grossAmount,
//       platformFee = 0,
//       processingFee = 0,
//       sourceId,
//       sourceType,
//       scheduledFor = new Date(),
//       paymentMethodId,
//       description,
//       metadata,
//     } = params;

//     // Validate required fields
//     if (!userId || !type || !direction || grossAmount <= 0) {
//       throw new Error("Invalid transaction parameters");
//     }

//     const netAmount = grossAmount - platformFee - processingFee;

//     return await this.prisma.transactions.create({
//       data: {
//         id: uuidv4(),
//         userId,
//         type,
//         direction,
//         grossAmount,
//         netAmount,
//         platformFee,
//         processingFee,
//         sourceId,
//         sourceType: sourceType as TransactionSource,
//         scheduledFor,
//         paymentMethodId,
//         description,
//         metadata,
//         status: "pending" as TransactionStatus,
//         category: "one_time" as TransactionCategory,
//         priority: "normal" as TransactionPriority,
//         currency: "USD", // Default, should be configurable
//       },
//     });
//   }

//   /**
//    * Processes pending transactions
//    * Called by scheduled job
//    */
//   async processPendingTransactions(limitCount: number = 50) {
//     const now = new Date();

//     const pendingTransactions = await this.prisma.transactions.findMany({
//       where: {
//         status: "pending",
//         scheduledFor: { lte: now },
//       },
//       include: { paymentMethod: true },
//       take: limitCount,
//       orderBy: { scheduledFor: "asc" },
//     });

//     const results = [];

//     for (const transaction of pendingTransactions) {
//       try {
//         if (transaction.direction === "inbound") {
//           // Process payment collection
//           const result = await this.processInboundTransaction(transaction);
//           results.push({ transactionId: transaction.id, ...result });
//         } else {
//           // Process payout
//           const result = await this.processOutboundTransaction(transaction);
//           results.push({ transactionId: transaction.id, ...result });
//         }
//       } catch (error) {
//         console.error(
//           `Failed to process transaction ${transaction.id}:`,
//           error
//         );
//         results.push({
//           transactionId: transaction.id,
//           success: false,
//           error: error instanceof Error ? error.message : "Unknown error",
//         });
//       }
//     }

//     return results;
//   }

//   //==============================================================================
//   // FINANCIAL AGGREGATIONS
//   //==============================================================================

//   /**
//    * Computes monthly financial aggregations for a specific period
//    * CRITICAL: Must be accurate for financial reporting
//    */
//   async computeMonthlyAggregations(period: AggregationPeriod) {
//     const { year, month, userId, teamId } = period;

//     // Calculate period boundaries
//     const periodStart = new Date(year, month - 1, 1); // month is 0-indexed
//     const periodEnd = new Date(year, month, 0, 23, 59, 59, 999); // Last day of month
//     const periodKey = `${year}-${month.toString().padStart(2, "0")}`;

//     return await this.prisma.$transaction(async (tx) => {
//       // Build where clause for filtering transactions
//       const whereClause: any = {
//         completedAt: {
//           gte: periodStart,
//           lte: periodEnd,
//         },
//         status: "completed",
//       };

//       if (userId) whereClause.userId = userId;
//       if (teamId) whereClause.teamId = teamId;

//       // Get all completed transactions for the period
//       const transactions = await tx.transactions.findMany({
//         where: whereClause,
//         include: { subscription: true },
//       });

//       // Initialize aggregation object
//       const aggregation = {
//         userId,
//         teamId,
//         year,
//         month,
//         periodKey,

//         // Revenue metrics
//         subscriptionRevenue: 0,
//         platformFeeRevenue: 0,
//         auctionFeeRevenue: 0,
//         oveargeRevenue: 0,
//         totalRevenue: 0,

//         // Payout metrics
//         creatorPayouts: 0,
//         bonusPayouts: 0,
//         refundsIssued: 0,
//         totalPayouts: 0,

//         // Net position
//         netIncome: 0,
//         platformFees: 0,

//         // Transaction counts
//         subscriptionCount: 0,
//         payoutCount: 0,
//         refundCount: 0,
//         totalTransactions: transactions.length,

//         // Success metrics
//         successfulRevenue: 0,
//         failedRevenue: 0,
//         successfulPayouts: 0,
//         failedPayouts: 0,
//         revenueSuccessRate: 0,
//         payoutSuccessRate: 0,

//         // Subscription metrics (if user-level aggregation)
//         newSubscriptions: 0,
//         canceledSubscriptions: 0,
//         activeSubscriptions: 0,
//         subscriptionChurnRate: 0,
//         avgRevenuePerUser: 0,

//         // Pending amounts
//         pendingRevenue: 0,
//         pendingPayouts: 0,

//         isComplete: true, // Mark as complete since we're aggregating historical data
//       };

//       // Process each transaction
//       for (const txn of transactions) {
//         if (txn.direction === "inbound") {
//           // Revenue transaction
//           aggregation.totalRevenue += txn.netAmount;
//           aggregation.successfulRevenue += txn.netAmount;
//           aggregation.platformFees += txn.processingFee;

//           switch (txn.type) {
//             case "subscription_fee":
//               aggregation.subscriptionRevenue += txn.netAmount;
//               aggregation.subscriptionCount++;
//               break;
//             case "platform_fee":
//               aggregation.platformFeeRevenue += txn.netAmount;
//               break;
//             case "auction_fee":
//               aggregation.auctionFeeRevenue += txn.netAmount;
//               break;
//             case "overage_charge":
//               aggregation.oveargeRevenue += txn.netAmount;
//               break;
//           }
//         } else {
//           // Payout transaction
//           aggregation.totalPayouts += txn.netAmount;
//           aggregation.successfulPayouts += txn.netAmount;
//           aggregation.payoutCount++;

//           switch (txn.type) {
//             case "creator_payout":
//             case "campaign_payout":
//             case "auction_payout":
//               aggregation.creatorPayouts += txn.netAmount;
//               break;
//             case "bonus_payout":
//               aggregation.bonusPayouts += txn.netAmount;
//               break;
//             case "refund":
//               aggregation.refundsIssued += txn.netAmount;
//               aggregation.refundCount++;
//               break;
//           }
//         }
//       }

//       // Calculate net income
//       aggregation.netIncome =
//         aggregation.totalRevenue - aggregation.totalPayouts;

//       // Calculate success rates
//       const totalRevenueAttempts =
//         aggregation.successfulRevenue + aggregation.failedRevenue;
//       const totalPayoutAttempts =
//         aggregation.successfulPayouts + aggregation.failedPayouts;

//       aggregation.revenueSuccessRate =
//         totalRevenueAttempts > 0
//           ? (aggregation.successfulRevenue / totalRevenueAttempts) * 100
//           : 100;
//       aggregation.payoutSuccessRate =
//         totalPayoutAttempts > 0
//           ? (aggregation.successfulPayouts / totalPayoutAttempts) * 100
//           : 100;

//       // Get pending transactions for the period
//       const pendingTransactions = await tx.transactions.findMany({
//         where: {
//           ...whereClause,
//           status: "pending",
//         },
//       });

//       for (const pending of pendingTransactions) {
//         if (pending.direction === "inbound") {
//           aggregation.pendingRevenue += pending.grossAmount;
//         } else {
//           aggregation.pendingPayouts += pending.grossAmount;
//         }
//       }

//       // Handle subscription-specific metrics (only for user-level aggregations)
//       if (userId && !teamId) {
//         // Count new subscriptions in this period
//         const newSubs = await tx.subscriptions.count({
//           where: {
//             userId,
//             createdAt: {
//               gte: periodStart,
//               lte: periodEnd,
//             },
//           },
//         });
//         aggregation.newSubscriptions = newSubs;

//         // Count canceled subscriptions in this period
//         const canceledSubs = await tx.subscriptions.count({
//           where: {
//             userId,
//             canceledAt: {
//               gte: periodStart,
//               lte: periodEnd,
//             },
//           },
//         });
//         aggregation.canceledSubscriptions = canceledSubs;

//         // Count active subscriptions at end of period
//         const activeSubs = await tx.subscriptions.count({
//           where: {
//             userId,
//             status: { in: ["active", "trialing"] },
//             createdAt: { lte: periodEnd },
//           },
//         });
//         aggregation.activeSubscriptions = activeSubs;

//         // Calculate churn rate
//         const startOfPeriodSubs = activeSubs + newSubs - canceledSubs;
//         aggregation.subscriptionChurnRate =
//           startOfPeriodSubs > 0 ? (canceledSubs / startOfPeriodSubs) * 100 : 0;

//         // Calculate ARPU
//         aggregation.avgRevenuePerUser =
//           activeSubs > 0 ? aggregation.subscriptionRevenue / activeSubs : 0;
//       }

//       // Upsert the aggregation record
//       const aggregateData = await tx.financial_monthly_aggregates.upsert({
//         where: {
//           userId_year_month_teamId: {
//             userId: userId!,
//             year,
//             month,
//             teamId: teamId!,
//           },
//         },
//         create: aggregation as any,
//         update: aggregation as any,
//       });

//       return aggregateData;
//     });
//   }

//   /**
//    * Runs monthly aggregation for all users/teams
//    * Called by scheduled job
//    */
//   async runMonthlyAggregations(year?: number, month?: number) {
//     const now = new Date();
//     const targetYear = year || now.getFullYear();
//     const targetMonth = month || now.getMonth() + 1;

//     // Get all users who had transactions in the target month
//     const usersWithTransactions = await this.prisma.transactions.groupBy({
//       by: ["userId"],
//       where: {
//         completedAt: {
//           gte: new Date(targetYear, targetMonth - 1, 1),
//           lte: new Date(targetYear, targetMonth, 0, 23, 59, 59, 999),
//         },
//       },
//     });

//     const results = [];

//     // Process user-level aggregations
//     for (const { userId } of usersWithTransactions) {
//       try {
//         const result = await this.computeMonthlyAggregations({
//           year: targetYear,
//           month: targetMonth,
//           userId,
//         });
//         results.push({
//           type: "user",
//           userId,
//           success: true,
//           aggregationId: result.id,
//         });
//       } catch (error) {
//         console.error(`Failed to aggregate for user ${userId}:`, error);
//         results.push({
//           type: "user",
//           userId,
//           success: false,
//           error: error instanceof Error ? error.message : "Unknown error",
//         });
//       }
//     }

//     // Process platform-level aggregation (no userId filter)
//     try {
//       const platformResult = await this.computeMonthlyAggregations({
//         year: targetYear,
//         month: targetMonth,
//       });
//       results.push({
//         type: "platform",
//         success: true,
//         aggregationId: platformResult.id,
//       });
//     } catch (error) {
//       console.error("Failed to aggregate platform metrics:", error);
//       results.push({
//         type: "platform",
//         success: false,
//         error: error instanceof Error ? error.message : "Unknown error",
//       });
//     }

//     return results;
//   }

//   //==============================================================================
//   // PAYMENT PROVIDER INTEGRATION STUBS
//   //==============================================================================

//   /**
//    * Process payment with external provider
//    * TODO: Implement actual payment provider integration
//    */
//   private async processPaymentWithProvider(
//     paymentMethod: any,
//     amount: number,
//     currency: string,
//     transactionId: string
//   ): Promise<{
//     success: boolean;
//     transactionId?: string;
//     processingFee?: number;
//     error?: string;
//   }> {
//     // This is a stub - replace with actual payment provider logic
//     // For Stripe: stripe.paymentIntents.create()
//     // For PayPal: paypal.payments.create()

//     console.log(
//       `Processing payment: ${amount} ${currency} with method ${paymentMethod.id} for transaction ${transactionId}`
//     );

//     // Simulate payment processing
//     const isSuccess = Math.random() > 0.1; // 90% success rate for simulation

//     if (isSuccess) {
//       return {
//         success: true,
//         transactionId: `ext_${Date.now()}`,
//         processingFee: amount * 0.029 + 0.3, // Stripe-like fee structure
//       };
//     } else {
//       return {
//         success: false,
//         error: "Insufficient funds", // Example error
//       };
//     }
//   }

//   /**
//    * Process inbound transaction (collecting money)
//    */
//   private async processInboundTransaction(
//     transaction: any
//   ): Promise<TransactionProcessingResult> {
//     try {
//       // For inbound transactions, we need to collect money from the user
//       if (!transaction.paymentMethod) {
//         return {
//           success: false,
//           error: "No payment method available for transaction",
//         };
//       }

//       // Process payment with the payment provider
//       const paymentResult = await this.processPaymentWithProvider(
//         transaction.paymentMethod,
//         transaction.grossAmount,
//         transaction.currency,
//         transaction.id
//       );

//       if (paymentResult.success) {
//         // Update transaction as completed
//         await this.prisma.transactions.update({
//           where: { id: transaction.id },
//           data: {
//             status: "completed" as TransactionStatus,
//             completedAt: new Date(),
//             externalTxId: paymentResult.transactionId,
//             netAmount:
//               transaction.grossAmount - (paymentResult.processingFee || 0),
//             processingFee: paymentResult.processingFee || 0,
//           },
//         });

//         return {
//           success: true,
//           transactionId: paymentResult.transactionId,
//           processingFee: paymentResult.processingFee,
//         };
//       } else {
//         // Update transaction as failed
//         await this.prisma.transactions.update({
//           where: { id: transaction.id },
//           data: {
//             status: "failed" as TransactionStatus,
//             failureReason: paymentResult.error,
//             retryCount: transaction.retryCount + 1,
//             nextRetryAt:
//               transaction.retryCount < transaction.maxRetries
//                 ? new Date(Date.now() + 24 * 60 * 60 * 1000) // Retry in 24h
//                 : null,
//           },
//         });

//         return {
//           success: false,
//           error: paymentResult.error,
//         };
//       }
//     } catch (error) {
//       // Handle unexpected errors
//       await this.prisma.transactions.update({
//         where: { id: transaction.id },
//         data: {
//           status: "failed" as TransactionStatus,
//           failureReason:
//             error instanceof Error ? error.message : "Unknown error",
//         },
//       });

//       return {
//         success: false,
//         error: error instanceof Error ? error.message : "Unknown error",
//       };
//     }
//   }

//   /**
//    * Process outbound transaction (sending money to creators)
//    */
//   private async processOutboundTransaction(
//     transaction: any
//   ): Promise<TransactionProcessingResult> {
//     try {
//       // For outbound transactions, we need to send money to creators
//       if (!transaction.paymentMethod) {
//         return {
//           success: false,
//           error: "No payout method available for transaction",
//         };
//       }

//       // Verify the payment method can receive payouts
//       if (!transaction.paymentMethod.canReceivePayouts) {
//         return {
//           success: false,
//           error: "Payment method cannot receive payouts",
//         };
//       }

//       // Process payout with the payment provider
//       const payoutResult = await this.processPayoutWithProvider(
//         transaction.paymentMethod,
//         transaction.grossAmount,
//         transaction.currency,
//         transaction.id
//       );

//       if (payoutResult.success) {
//         // Update transaction as completed
//         await this.prisma.transactions.update({
//           where: { id: transaction.id },
//           data: {
//             status: "completed" as TransactionStatus,
//             completedAt: new Date(),
//             externalTxId: payoutResult.transactionId,
//             netAmount:
//               transaction.grossAmount - (payoutResult.processingFee || 0),
//             processingFee: payoutResult.processingFee || 0,
//           },
//         });

//         return {
//           success: true,
//           transactionId: payoutResult.transactionId,
//           processingFee: payoutResult.processingFee,
//         };
//       } else {
//         // Update transaction as failed
//         await this.prisma.transactions.update({
//           where: { id: transaction.id },
//           data: {
//             status: "failed" as TransactionStatus,
//             failureReason: payoutResult.error,
//             retryCount: transaction.retryCount + 1,
//             nextRetryAt:
//               transaction.retryCount < transaction.maxRetries
//                 ? new Date(Date.now() + 24 * 60 * 60 * 1000) // Retry in 24h
//                 : null,
//           },
//         });

//         return {
//           success: false,
//           error: payoutResult.error,
//         };
//       }
//     } catch (error) {
//       // Handle unexpected errors
//       await this.prisma.transactions.update({
//         where: { id: transaction.id },
//         data: {
//           status: "failed" as TransactionStatus,
//           failureReason:
//             error instanceof Error ? error.message : "Unknown error",
//         },
//       });

//       return {
//         success: false,
//         error: error instanceof Error ? error.message : "Unknown error",
//       };
//     }
//   }

//   /**
//    * Process payout with external provider (new method for payouts)
//    * TODO: Implement actual payout provider integration
//    */
//   private async processPayoutWithProvider(
//     paymentMethod: any,
//     amount: number,
//     currency: string,
//     transactionId: string
//   ): Promise<{
//     success: boolean;
//     transactionId?: string;
//     processingFee?: number;
//     error?: string;
//   }> {
//     // This is a stub - replace with actual payout provider logic
//     // For Stripe: stripe.transfers.create() or stripe.payouts.create()
//     // For PayPal: paypal.payouts.create()

//     console.log(
//       `Processing payout: ${amount} ${currency} to method ${paymentMethod.id} for transaction ${transactionId}`
//     );

//     // Simulate payout processing
//     const isSuccess = Math.random() > 0.05; // 95% success rate for payouts

//     if (isSuccess) {
//       return {
//         success: true,
//         transactionId: `payout_${Date.now()}`,
//         processingFee: amount * 0.025, // 2.5% payout fee
//       };
//     } else {
//       return {
//         success: false,
//         error: "Payout method temporarily unavailable",
//       };
//     }
//   }
}

// Helper function to create the service with a singleton-like approach
export function createPaymentService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PaymentService(client);
}
