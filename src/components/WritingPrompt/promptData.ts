// components/WritingPrompt/promptData.ts
import { Prompt, PromptCategory, PromptExample } from "./types";

export const categories: PromptCategory[] = [
  { id: "all-prompts", name: "All prompts" },
  { id: "provide-value", name: "Provide value" },
  { id: "be-open", name: "Be open & vulnerable" },
  { id: "inspire-people", name: "Inspire people" },
  { id: "already-happened", name: "Already happened" },
  { id: "build-in-public", name: "Build in Public" },
  { id: "evergreen", name: "Evergreen" },
  { id: "just-happening", name: "Just Happening" },
  { id: "weekend", name: "Weekend" },
  { id: "show-support", name: "Show your support" },
  { id: "new-learning", name: "A new learning" },
  { id: "personality", name: "Personality" },
  { id: "engagement", name: "Engagement" },
  { id: "not-happened", name: "Not happened yet" },
  { id: "involve-audience", name: "Involve your audience" },
  { id: "share-achievement", name: "Share an achievement" },
];

export const prompts: Prompt[] = [
  {
    id: "bold-observation",
    title: "Make a bold, provoking observation",
    description:
      "It might be something that you genuinely think, but taken to its extreme.",
    categoryId: "personality",
  },
  {
    id: "repurpose-reply",
    title: "Repurpose a reply to a question you're often being asked",
    description:
      "For example, a friend's request or a frequent question about your business/product.",
    categoryId: "provide-value",
    isThreadFriendly: true,
  },
  {
    id: "weekend-program",
    title: "What's your program for the weekend?",
    description: "Involve your audience asking a question for better results.",
    categoryId: "weekend",
  },
  {
    id: "share-story",
    title: "What's your story? Share why you changed things.",
    description: "Make it aspirational, show the change.",
    categoryId: "personality",
    isThreadFriendly: true,
  },
  {
    id: "today-plan",
    title: "What's your plan for today?",
    description: "Optionally, ask your followers what's theirs.",
    categoryId: "just-happening",
  },
  {
    id: "how-to-guide",
    title: "Share a how-to guide about something you care about",
    description: "How can you help your audience reach the goal?",
    categoryId: "provide-value",
    isThreadFriendly: true,
  },
  {
    id: "offer-help",
    title: "Offer your help to other people",
    description:
      "If you're good at something and have time to help, this is always a great way to connect.",
    categoryId: "provide-value",
  },
];

export const examples: Record<string, PromptExample[]> = {
  "offer-help": [
    {
      author: {
        name: "Matt Pocock",
        username: "@mattpocockuk",
        avatar: "/avatars/matt.jpg",
        authorProfileUrl: "https://twitter.com/mattpocockuk",
      },
      content: `Reply with your TypeScript error message, and I'll translate it to plain English.

"Parameter 'val' implicitly has an 'any' type."

"We don't know what type 'val' is supposed to be. Could you add a type annotation?"`,
      date: "8:39 PM · Apr 21, 2022",
      sourceUrl: "https://twitter.com/mattpocockuk/status/1517197265562750976",
    },
    {
      author: {
        name: "Josh Pigford",
        username: "@Shpigford",
        avatar: "/avatars/josh.jpg",
        authorProfileUrl: "https://twitter.com/Shpigford",
      },
      content: `🖼️📲 AI-generated art request thread!

Reply with subject matter that you think would be interesting and I'll reply to you with an AI-generated piece of art!

Be as specific or as vague as you'd like. Including certain styles, artists or moods is perfectly fine.`,
      date: "12:55 AM · Apr 26, 2022",
      sourceUrl: "https://twitter.com/Shpigford/status/1518763689605001216",
    },
    {
      author: {
        name: "Alex Llull",
        username: "@AlexLlullTW",
        avatar: "/avatars/alex.jpg",
        authorProfileUrl: "https://twitter.com/AlexLlullTW",
      },
      content: `I'm on a boat and I have 5h to kill 🚢

Comment with a thread idea and I'll write a hook for it 👇`,
      date: "12:30 PM · Apr 8, 2022",
      sourceUrl: "https://twitter.com/AlexLlullTW/status/1512416009922945029",
    },
    {
      author: {
        name: "Brian Lovin",
        username: "@brian_lovin",
        avatar: "/avatars/brian.jpg",
        authorProfileUrl: "https://twitter.com/brian_lovin",
      },
      content: `I'm working with several startups that are very hungry for founding designers / heads of design / senior++ product design talent. If you're even remotely considering taking a plunge into startup life, let me help you de-risk with intros to some of my favorite founders.`,
      date: "3:15 PM · Apr 12, 2022",
      sourceUrl: "https://twitter.com/brian_lovin/status/1514004855967502336",
    },
  ],
};
