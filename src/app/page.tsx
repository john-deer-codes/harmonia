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
import { cn } from "@/utils/ts-merge";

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
      className="bg-neutral-900 rounded-xl p-6 shadow-lg border border-neutral-800"
    >
      <Icon className="h-8 w-8 text-blue-400 mb-4" />
      <div className="text-3xl font-bold text-white mb-2">
        {count.toLocaleString()}+
      </div>
      <div className="text-neutral-400">{label}</div>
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
    <Card className="relative p-6 bg-neutral-900/80 backdrop-blur-sm border border-neutral-800 hover:border-blue-900 transition-all">
      <Icon className="h-10 w-10 text-blue-400 mb-4" />
      <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
      <p className="text-neutral-400">{description}</p>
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
    <div className="w-16 h-16 rounded-full bg-blue-500 text-white flex items-center justify-center text-2xl font-bold mb-4">
      {number}
    </div>
    <Icon className="w-8 h-8 text-blue-400 mb-4" />
    <h3 className="text-xl font-semibold text-white mb-2 text-center">
      {title}
    </h3>
    <p className="text-neutral-400 text-center max-w-sm">{description}</p>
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
    className="bg-neutral-900 rounded-xl p-6 shadow-lg border border-neutral-800 hover:border-blue-900 transition-all"
  >
    <div className="flex items-center gap-4 mb-6">
      <Icon className="w-10 h-10 text-blue-400" />
      <h3 className="text-xl font-semibold text-white">{platform}</h3>
    </div>
    <div className="grid grid-cols-2 gap-4">
      {metrics.map((metric, index) => (
        <div key={index} className="text-center">
          <div className="text-2xl font-bold text-blue-400">{metric.value}</div>
          <div className="text-sm text-neutral-400">{metric.label}</div>
        </div>
      ))}
    </div>
  </motion.div>
);

export default function LandingPage() {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        {/* Background Gradient Animation */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-900/20 via-blue-800/10 to-blue-700/5 animate-gradient" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 sm:pt-24 sm:pb-20">
          <div className="text-center space-y-8">
            {/* Main Heading */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white"
            >
              Elevate Your
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-blue-600">
                {" "}
                Twitter
              </span>{" "}
              Presence
            </motion.h1>

            {/* Subheading */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="max-w-2xl mx-auto text-lg sm:text-xl text-neutral-400"
            >
              Harmonia is the specialized content management and collaboration
              platform built for Twitter creators in the crypto community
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
                className="bg-blue-500 hover:bg-blue-600 text-white px-8 py-6 rounded-full text-lg font-semibold"
                onClick={() => router.push("/overview")}
              >
                Get Started
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-2 border-neutral-700 hover:border-blue-800 px-8 py-6 rounded-full text-lg font-semibold"
                onClick={() =>
                  window.open(
                    "https://x.com/ChainedSolana/status/1901622907412836706",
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
                { icon: Twitter, text: "Twitter Optimized" },
              ].map((feature, index) => (
                <div
                  key={index}
                  className="flex flex-col items-center p-4 rounded-xl bg-neutral-900/50 backdrop-blur-sm border border-neutral-800 hover:border-blue-900 transition-all"
                >
                  <feature.icon className="h-8 w-8 text-blue-400 mb-2" />
                  <span className="text-sm font-medium text-neutral-300">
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
            <StatCard value={1500} label="Crypto Creators" icon={Users} />
            <StatCard value={8000} label="Hours Saved" icon={Clock} />
            <StatCard value={12000} label="Scheduled Posts" icon={Calendar} />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-neutral-950 to-black">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              Powerful Features for Twitter Creators
            </h2>
            <p className="text-lg text-neutral-400 max-w-2xl mx-auto">
              Streamline your workflow with tools designed specifically for the
              crypto community
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <FeatureCard
              title="Better Tweet Editor"
              description="Intuitive interface designed specifically for Twitter's format with automatic draft saving"
              icon={PenTool}
              gradient="bg-gradient-to-r from-blue-600/20 to-blue-400/20"
            />
            <FeatureCard
              title="Cross-Device Compatibility"
              description="Work on any device with an internet browser, no installations required"
              icon={Globe}
              gradient="bg-gradient-to-r from-blue-500/20 to-blue-700/20"
            />
            <FeatureCard
              title="Seamless Collaboration"
              description="Share drafts with team members and clients for feedback, just like Google Docs"
              icon={Users}
              gradient="bg-gradient-to-r from-blue-600/20 to-blue-400/20"
            />
            <FeatureCard
              title="Smart Scheduling"
              description="Schedule posts for optimal timing to maintain your online presence"
              icon={Calendar}
              gradient="bg-gradient-to-r from-blue-500/20 to-blue-700/20"
            />
            <FeatureCard
              title="Progress Tracking"
              description="GitHub-like activity tracking for content creators to visualize consistency"
              icon={BarChart}
              gradient="bg-gradient-to-r from-blue-600/20 to-blue-400/20"
            />
            <FeatureCard
              title="Creator Trust Infrastructure"
              description="Blockchain technology ensuring fair compensation and reliable delivery"
              icon={Shield}
              gradient="bg-gradient-to-r from-blue-500/20 to-blue-700/20"
            />
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-black to-neutral-950" />
        <div className="max-w-7xl mx-auto relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              How Harmonia Works
            </h2>
            <p className="text-lg text-neutral-400 max-w-2xl mx-auto">
              Three simple steps to transform your Twitter content strategy
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <StepCard
              number="1"
              title="Create & Collaborate"
              description="Write tweets and threads with an interface designed for Twitter's format"
              icon={FileEdit}
            />
            <StepCard
              number="2"
              title="Schedule & Optimize"
              description="Schedule posts for peak engagement times to maximize reach"
              icon={Calendar}
            />
            <StepCard
              number="3"
              title="Track & Improve"
              description="Monitor your progress and engagement to refine your strategy"
              icon={BarChart}
            />
          </div>
        </div>
      </section>

      {/* The Harmonia Suite */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-neutral-950 to-black">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              The Harmonia Suite
            </h2>
            <p className="text-lg text-neutral-400 max-w-2xl mx-auto">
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
              <FileText className="h-10 w-10 text-blue-400 mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">
                Content Management
              </h3>
              <p className="text-neutral-400">
                Powerful tools for creating, editing, scheduling, and publishing
                Twitter content
              </p>
              <ul className="mt-4 space-y-2">
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Draft saving protection
                </li>
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Thread creation
                </li>
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Optimized scheduling
                </li>
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-neutral-900 rounded-xl p-6 shadow-lg border border-neutral-800"
            >
              <Users className="h-10 w-10 text-blue-400 mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">
                Collaboration Platform
              </h3>
              <p className="text-neutral-400">
                Work with team members and clients without sharing logins
              </p>
              <ul className="mt-4 space-y-2">
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Real-time feedback
                </li>
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Permission controls
                </li>
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Version history
                </li>
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-neutral-900 rounded-xl p-6 shadow-lg border border-neutral-800"
            >
              <Link className="h-10 w-10 text-blue-400 mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">
                Trust Infrastructure
              </h3>
              <p className="text-neutral-400">
                Blockchain technology ensuring fair compensation and reliable
                delivery
              </p>
              <ul className="mt-4 space-y-2">
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Performance verification
                </li>
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Automated payments
                </li>
                <li className="flex items-center text-neutral-300">
                  <CheckCircle className="h-5 w-5 text-blue-400 mr-2" />
                  Transparent agreements
                </li>
              </ul>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Future Vision */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-black to-neutral-950"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              The Future of Creator Economy
            </h2>
            <p className="text-lg text-neutral-400 max-w-2xl mx-auto">
              Building the infrastructure layer for creator-brand relationships
            </p>
          </div>

          <div className="bg-gradient-to-r from-blue-900/30 to-blue-700/30 rounded-2xl p-8 shadow-lg border border-blue-800/50">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="w-full md:w-2/3">
                <h3 className="text-2xl font-semibold text-white mb-4">
                  Tokenizing Attention as Capital
                </h3>
                <p className="text-neutral-300 mb-4">
                  We're evolving from a content planning platform into the
                  comprehensive infrastructure powering the creator economy on
                  Twitter, with a focus on the crypto community's unique needs.
                </p>
                <p className="text-neutral-300">
                  By bridging the trust gap between creators and brands without
                  unnecessary intermediaries, Harmonia is positioning itself at
                  the center of a more efficient, transparent, and rewarding
                  ecosystem for all participants.
                </p>
              </div>
              <div className="w-full md:w-1/3 flex justify-center">
                <Zap className="h-32 w-32 text-blue-400" />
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
        className="py-12 px-4 sm:px-6 lg:px-8 bg-blue-600"
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="text-white">
            <h2 className="text-2xl font-bold mb-2">
              Ready to Transform Your Twitter Strategy?
            </h2>
            <p className="text-blue-100">
              Join the growing community of crypto creators using Harmonia
            </p>
          </div>
          <Button
            size="lg"
            className="bg-black text-white border border-blue-400 hover:bg-neutral-900 rounded-full"
            onClick={() => router.push("/register")}
          >
            Get Started Now
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </div>
      </motion.section>
    </div>
  );
}
