"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  Twitter,
  MessagesSquare,
  Users,
  Clock,
  Calendar,
  Edit,
  Share2,
  PenTool,
  BarChart,
  FileEdit,
  CheckCircle,
  Link,
  FileText,
  Zap,
  Shield,
  Globe,
  Database,
  Briefcase,
  Award,
  DollarSign,
  Anchor,
  Shuffle,
  TrendingUp,
  Gavel,
  Sparkles,
  Settings,
  ShieldCheck,
  Key,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useState } from "react";
import {
  FeatureCardProps,
  IntegrationCardProps,
  StatCardProps,
  StepCardProps,
  FeatureHighlight,
} from "@/types/landing";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import Header from "@/components/shared/Header";

const StatCard = ({ value, label, icon: Icon }: StatCardProps) => {
  const [count, setCount] = useState(0);

  // Animate count on view
  const animateCount = () => {
    const duration = 2000;
    const steps = 60;
    const stepValue = value / steps;
    let current = 0;

    const timer = setInterval(() => {
      current += stepValue;
      if (current >= value) {
        setCount(value);
        clearInterval(timer);
      } else {
        setCount(Math.floor(current));
      }
    }, duration / steps);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      onViewportEnter={animateCount}
      className="bg-card rounded-xl p-6 shadow-lg border border-border"
    >
      <Icon className="h-8 w-8 text-primary mb-4" />
      <div className="text-3xl font-bold text-foreground mb-2">
        {count.toLocaleString()}+
      </div>
      <div className="text-muted-foreground">{label}</div>
    </motion.div>
  );
};

const FeatureCard = ({
  title,
  description,
  icon: Icon,
  gradient,
}: FeatureCardProps) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    className="relative group"
  >
    <div
      className={`absolute inset-0 rounded-xl ${gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
    />
    <Card className="relative p-6 bg-card/80 backdrop-blur-sm border border-border hover:border-primary transition-all">
      <Icon className="h-10 w-10 text-primary mb-4" />
      <h3 className="text-xl font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-muted-foreground">{description}</p>
    </Card>
  </motion.div>
);

const StepCard = ({
  number,
  title,
  description,
  icon: Icon,
}: StepCardProps) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    className="relative flex flex-col items-center"
  >
    <div className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold mb-4">
      {number}
    </div>
    <Icon className="w-8 h-8 text-primary mb-4" />
    <h3 className="text-xl font-semibold text-foreground mb-2 text-center">
      {title}
    </h3>
    <p className="text-muted-foreground text-center max-w-sm">{description}</p>
  </motion.div>
);

const IntegrationCard = ({
  platform,
  icon: Icon,
  metrics,
}: IntegrationCardProps) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.95 }}
    whileInView={{ opacity: 1, scale: 1 }}
    viewport={{ once: true }}
    className="bg-card rounded-xl p-6 shadow-lg border border-border hover:border-primary transition-all"
  >
    <div className="flex items-center gap-4 mb-6">
      <Icon className="w-10 h-10 text-primary" />
      <h3 className="text-xl font-semibold text-foreground">{platform}</h3>
    </div>
    <div className="grid grid-cols-2 gap-4">
      {metrics.map((metric, index) => (
        <div key={index} className="text-center">
          <div className="text-2xl font-bold text-primary">{metric.value}</div>
          <div className="text-sm text-muted-foreground">{metric.label}</div>
        </div>
      ))}
    </div>
  </motion.div>
);

export default function LandingPage() {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        {/* Header positioned absolutely over hero */}
        <Header
          variant="transparent"
          className="absolute top-0 left-0 right-0 z-50"
        />

        {/* Background Gradient Animation */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-900/20 via-blue-800/10 to-blue-700/5 animate-gradient" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-16 sm:pt-36 sm:pb-20">
          <div className="text-center space-y-8">
            {/* Main Heading */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground"
            >
              Elevate Your
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-600">
                {" "}
                Social
              </span>{" "}
              Presence
            </motion.h1>

            {/* Subheading */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="max-w-2xl mx-auto text-lg sm:text-xl text-muted-foreground"
            >
              Harmonia is a comprehensive content management and collaboration
              platform designed to transform how creators and brands work
              together on Twitter
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="flex flex-col sm:flex-row gap-4 justify-center"
            >
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-6 rounded-full text-lg font-semibold"
                onClick={() => router.push("/content")}
              >
                Get Started
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-2 border-border hover:border-primary px-8 py-6 rounded-full text-lg font-semibold text-foreground"
                onClick={() =>
                  window.open(
                    "https://www.youtube.com/watch?v=TiTVrih-CcU",
                    "_blank",
                    "noopener noreferrer"
                  )
                }
              >
                View Demo
              </Button>
            </motion.div>

            {/* Feature Highlights */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto mt-16"
            >
              {[
                { icon: Edit, text: "Content Creation" },
                { icon: Calendar, text: "Post Scheduling" },
                { icon: Share2, text: "Collaboration" },
                { icon: Briefcase, text: "Brand Campaigns" },
              ].map((feature, index) => (
                <div
                  key={index}
                  className="flex flex-col items-center p-4 rounded-xl bg-card/50 backdrop-blur-sm border border-border hover:border-primary transition-all"
                >
                  <feature.icon className="h-8 w-8 text-primary mb-2" />
                  <span className="text-sm font-medium text-muted-foreground">
                    {feature.text}
                  </span>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Statistics Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <StatCard value={25000} label="Tweets Created" icon={Twitter} />
            <StatCard value={3500} label="Active Creators" icon={Users} />
            <StatCard value={8000} label="Hours Saved" icon={Clock} />
            <StatCard value={12000} label="Scheduled Posts" icon={Calendar} />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-muted to-background">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Powerful Features for Content Creators
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Streamline your workflow with tools designed for the modern
              creator economy
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <FeatureCard
              title="Advanced Content Studio"
              description="Intuitive interface designed specifically for Twitter with draft saving, thread creation, and media management"
              icon={PenTool}
              gradient="bg-gradient-to-r from-blue-600/20 to-blue-400/20"
            />
            <FeatureCard
              title="Team Collaboration"
              description="Share drafts with team members and clients for feedback with granular permission controls"
              icon={Users}
              gradient="bg-gradient-to-r from-blue-500/20 to-blue-700/20"
            />
            <FeatureCard
              title="Smart Calendar"
              description="Schedule posts for optimal engagement times with visual content planning across your team"
              icon={Calendar}
              gradient="bg-gradient-to-r from-blue-600/20 to-blue-400/20"
            />
            <FeatureCard
              title="Campaign Marketplace"
              description="Connect with brands looking for creators, apply to campaigns, and track deliverables all in one place"
              icon={Briefcase}
              gradient="bg-gradient-to-r from-blue-500/20 to-blue-700/20"
            />
            <FeatureCard
              title="Premium Slot Auctions"
              description="Monetize your content schedule by auctioning premium posting slots to brands and sponsors"
              icon={Gavel}
              gradient="bg-gradient-to-r from-blue-600/20 to-blue-400/20"
            />
            <FeatureCard
              title="Analytics Dashboard"
              description="Track engagement metrics, audience growth, and content performance to optimize your strategy"
              icon={BarChart}
              gradient="bg-gradient-to-r from-blue-500/20 to-blue-700/20"
            />
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-background to-muted" />
        <div className="max-w-7xl mx-auto relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              How Harmonia Works
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Three simple steps to transform your content strategy
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <StepCard
              number="1"
              title="Create & Collaborate"
              description="Craft exceptional content with teammates using our specialized Twitter editor and collaboration tools"
              icon={FileEdit}
            />
            <StepCard
              number="2"
              title="Connect & Monetize"
              description="Join campaigns, auction premium content slots, and build relationships with brands"
              icon={DollarSign}
            />
            <StepCard
              number="3"
              title="Analyze & Optimize"
              description="Track performance metrics and audience growth to continuously improve your strategy"
              icon={TrendingUp}
            />
          </div>
        </div>
      </section>

      {/* The Harmonia Suite */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-muted to-background">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              The Harmonia Suite
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              A comprehensive platform powering creator-brand relationships
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-neutral-900 rounded-xl p-6 shadow-lg border border-neutral-800"
            >
              <FileText className="h-10 w-10 text-primary mb-4" />
              <h3 className="text-xl font-semibold text-foreground mb-2">
                Creator Tools
              </h3>
              <p className="text-muted-foreground">
                Everything you need to create and manage exceptional Twitter
                content
              </p>
              <ul className="mt-4 space-y-2">
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Advanced tweet composer
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Thread creation
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Smart content calendar
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Analytics dashboard
                </li>
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-neutral-900 rounded-xl p-6 shadow-lg border border-neutral-800"
            >
              <Briefcase className="h-10 w-10 text-primary mb-4" />
              <h3 className="text-xl font-semibold text-foreground mb-2">
                Brand Collaboration
              </h3>
              <p className="text-muted-foreground">
                Connect with brands and monetize your influence
              </p>
              <ul className="mt-4 space-y-2">
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Campaign marketplace
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Premium slot auctions
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Performance-based rewards
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Secure payment system
                </li>
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-neutral-900 rounded-xl p-6 shadow-lg border border-neutral-800"
            >
              <ShieldCheck className="h-10 w-10 text-primary mb-4" />
              <h3 className="text-xl font-semibold text-foreground mb-2">
                Trust & Security
              </h3>
              <p className="text-muted-foreground">
                Advanced security features and transparent processes
              </p>
              <ul className="mt-4 space-y-2">
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Secure account access
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Transparent agreements
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Dispute resolution
                </li>
                <li className="flex items-center text-muted-foreground">
                  <CheckCircle className="h-5 w-5 text-primary mr-2" />
                  Blockchain-verified delivery
                </li>
              </ul>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Premium Slot Section */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-background to-muted"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Premium Slot Marketplace
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              A revolutionary way to monetize your Twitter influence
            </p>
          </div>

          <div className="bg-gradient-to-r from-primary/30 to-primary/20 rounded-2xl p-8 shadow-lg border border-primary/50">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-full md:w-2/3">
                <h3 className="text-2xl font-semibold text-foreground mb-4">
                  Auction Your Content Slots
                </h3>
                <p className="text-muted-foreground mb-4">
                  Turn your posting schedule into a valuable asset. Create and
                  auction premium time slots on your Twitter account to brands
                  seeking your audience.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                  <div className="flex items-start">
                    <Gavel className="h-5 w-5 text-primary mr-2 mt-1" />
                    <div>
                      <h4 className="font-medium text-foreground">
                        Transparent Bidding
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        Competitive auction system ensures fair market pricing
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start">
                    <Calendar className="h-5 w-5 text-primary mr-2 mt-1" />
                    <div>
                      <h4 className="font-medium text-foreground">
                        Flexible Scheduling
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        Create slots that fit your content strategy
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start">
                    <Lock className="h-5 w-5 text-primary mr-2 mt-1" />
                    <div>
                      <h4 className="font-medium text-foreground">
                        Secure Payments
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        Funds held in escrow until content is delivered
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start">
                    <Award className="h-5 w-5 text-primary mr-2 mt-1" />
                    <div>
                      <h4 className="font-medium text-foreground">
                        Performance Metrics
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        Track engagement to increase future slot value
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="w-full md:w-1/3 flex justify-center">
                <Sparkles className="h-32 w-32 text-primary" />
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Future Vision */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-muted to-background"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              The Future of Creator Economy
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Building the infrastructure layer for creator-brand relationships
            </p>
          </div>

          <div className="bg-gradient-to-r from-primary/30 to-primary/20 rounded-2xl p-8 shadow-lg border border-primary/50">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-full md:w-2/3">
                <h3 className="text-2xl font-semibold text-foreground mb-4">
                  Transforming Social Media Collaboration
                </h3>
                <p className="text-muted-foreground mb-4">
                  Harmonia is evolving from a content planning platform into
                  comprehensive infrastructure powering the creator economy on
                  Twitter, with features designed for creators of all sizes.
                </p>
                <p className="text-neutral-300">
                  By bridging the trust gap between creators and brands without
                  unnecessary intermediaries, Harmonia is positioning itself at
                  the center of a more efficient, transparent, and rewarding
                  ecosystem for all participants.
                </p>
              </div>
              <div className="w-full md:w-1/3 flex justify-center">
                <Zap className="h-32 w-32 text-primary" />
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Final CTA */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="py-12 px-4 sm:px-6 lg:px-8 bg-primary"
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="text-primary-foreground">
            <h2 className="text-2xl font-bold mb-2 text-primary-foreground">
              Ready to Transform Your Content Strategy?
            </h2>
            <p className="text-primary-foreground/80">
              Join thousands of creators already using Harmonia
            </p>
          </div>
          <Button
            size="lg"
            className="bg-background text-foreground border border-primary hover:bg-accent rounded-full"
            onClick={() => router.push("/content")}
          >
            Get Started Now
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </div>
      </motion.section>
    </div>
  );
}
