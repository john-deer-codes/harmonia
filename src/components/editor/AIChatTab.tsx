import React, { useState } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface AIChatTabProps {
  className?: string;
}

const AIChatTab: React.FC<AIChatTabProps> = ({ className }) => {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Array<{id: string, content: string, isAI: boolean}>>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSendMessage = async () => {
    if (!message.trim()) return;

    const userMessage = { id: Date.now().toString(), content: message, isAI: false };
    setMessages(prev => [...prev, userMessage]);
    setMessage("");
    setIsLoading(true);

    // Simulate AI response
    setTimeout(() => {
      const aiMessage = { 
        id: (Date.now() + 1).toString(), 
        content: "I'm here to help you with your content! What would you like assistance with?", 
        isAI: true 
      };
      setMessages(prev => [...prev, aiMessage]);
      setIsLoading(false);
    }, 1000);
  };

  return (
    <div
      className={cn(
        "w-full bg-background overflow-hidden max-h-screen flex flex-col",
        "md:border-l md:border-border",
        className
      )}
    >
      {/* AI Chat Header */}
      <div className="border-b border-border p-4">
        <div className="flex items-center gap-2">
          <Bot size={20} className="text-blue-500" />
          <h2 className="text-lg font-semibold text-foreground">AI Assistant</h2>
          <Sparkles size={16} className="text-purple-400" />
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Get help with content ideas, editing, and optimization
        </p>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center text-muted-foreground">
            <Bot size={48} className="mx-auto mb-4 text-gray-600" />
            <p className="text-sm">Start a conversation with AI Assistant</p>
            <p className="text-xs mt-2">Ask for content suggestions, editing help, or writing tips</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex",
                msg.isAI ? "justify-start" : "justify-end"
              )}
            >
              <div
                className={cn(
                  "max-w-[80%] p-3 rounded-lg",
                  msg.isAI
                    ? "bg-muted text-foreground"
                    : "bg-blue-500 text-white"
                )}
              >
                <p className="text-sm">{msg.content}</p>
              </div>
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-muted p-3 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                <span className="text-sm text-muted-foreground">AI is thinking...</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Message Input */}
      <div className="border-t border-border p-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="Ask AI for help with your content..."
            className="flex-1 px-3 py-2 bg-muted rounded-lg text-sm placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isLoading}
          />
          <button
            onClick={handleSendMessage}
            disabled={!message.trim() || isLoading}
            className="px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIChatTab;