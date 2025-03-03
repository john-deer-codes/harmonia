// components/WritingPrompt/types.ts

export interface PromptCategory {
  id: string;
  name: string;
}

export interface Prompt {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  isThreadFriendly?: boolean;
}

export interface PromptExample {
  author: {
    name: string;
    username: string;
    avatar: string;
    authorProfileUrl: string;
  };
  content: string;
  date: string;
  sourceUrl: string;
}
