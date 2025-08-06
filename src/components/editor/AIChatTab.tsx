import React, { useState, useEffect, useRef } from "react";
import { Bot, Send, Sparkles, Mic, FileText, Image, X, Undo2, History, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import toast from "react-hot-toast";

interface AIChatTabProps {
  className?: string;
}

type InputMode = 'text' | 'audio' | 'file' | 'image';
type FilterType = 'thread' | 'tweet' | 'expose' | 'article';

interface Attachment {
  id: string;
  type: 'file' | 'text';
  name: string;
  content: string;
  size?: number;
}

const AIChatTab: React.FC<AIChatTabProps> = ({ className }) => {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Array<{id: string, content: string, isAI: boolean}>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('thread');
  const [isRecording, setIsRecording] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<Array<{id: string, title: string, lastEdited: Date, messages: Array<{id: string, content: string, isAI: boolean}>}>>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!message.trim() && inputMode === 'text') return;

    let messageContent = message;
    
    // Handle different input modes
    switch (inputMode) {
      case 'audio':
        messageContent = isRecording ? '[Recording...]' : '[Audio message]';
        break;
      case 'file':
        messageContent = '[Knowledge base file uploaded]';
        break;
      default:
        messageContent = message;
    }

    const userMessage = { id: Date.now().toString(), content: messageContent, isAI: false };
    setMessages(prev => [...prev, userMessage]);
    setMessage("");
    setInputMode('text'); // Reset to text mode after sending
    setIsRecording(false);
    setAttachments([]); // Clear attachments after sending
    setIsLoading(true);

    // Simulate AI response based on filter
    setTimeout(() => {
      let aiResponse = "I'm here to help you with your content! What would you like assistance with?";
      
      switch (selectedFilter) {
        case 'thread':
          aiResponse = `I'll help you create an engaging thread for your content. Let me analyze what you've provided and suggest a compelling thread structure.`;
          break;
        case 'tweet':
          aiResponse = `Perfect! I'll help you craft a powerful single tweet that captures your message effectively.`;
          break;
        case 'expose':
          aiResponse = `I'll help you create an exposé-style breakdown that reveals insights and gets people talking.`;
          break;
        case 'article':
          aiResponse = `Let me help you structure this into a well-formatted article with proper flow and engagement.`;
          break;
      }
      
      const aiMessage = { 
        id: (Date.now() + 1).toString(), 
        content: aiResponse, 
        isAI: true 
      };
      setMessages(prev => [...prev, aiMessage]);
      setIsLoading(false);
      // Auto-focus back to input after AI responds
      setTimeout(() => {
        textareaRef.current?.focus();
        // Save the updated conversation to history
        setTimeout(() => saveCurrentChatToHistory(), 100);
      }, 100);
    }, 1000);
  };

  const handleAudioToggle = () => {
    setIsRecording(!isRecording);
    setInputMode('audio');
    // TODO: Implement actual audio recording
  };

  const handleFileUpload = () => {
    fileInputRef.current?.click();
    setInputMode('file');
  };

  const handleImageUpload = () => {
    imageInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && attachments.length < 5) {
      try {
        const content = await file.text();
        const attachment: Attachment = {
          id: Date.now().toString(),
          type: 'file',
          name: file.name,
          content: content,
          size: file.size
        };
        setAttachments(prev => [...prev, attachment]);
        setInputMode('text');
      } catch (error) {
        console.error('Error reading file:', error);
        toast.error('Failed to read file');
      }
    } else if (attachments.length >= 5) {
      toast.error('Maximum 5 attachments allowed');
    }
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && attachments.length < 5) {
      // Create image attachment
      const attachment: Attachment = {
        id: Date.now().toString(),
        type: 'file', // Use 'file' type for images too
        name: file.name,
        content: `[Image: ${file.name}]`, // Placeholder content for images
        size: file.size
      };
      setAttachments(prev => [...prev, attachment]);
      toast.success('Image added as attachment');
      
      // Ensure we stay in text mode and focus the input
      setInputMode('text');
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 100);
    } else if (attachments.length >= 5) {
      toast.error('Maximum 5 attachments allowed');
    }
    
    // Reset the file input
    if (event.target) {
      event.target.value = '';
    }
  };

  const handlePromptClick = (prompt: string) => {
    setMessage(prompt);
    textareaRef.current?.focus();
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    const pastedText = event.clipboardData.getData('text');
    
    // If text is longer than 500 characters, create an attachment
    if (pastedText.length > 500 && attachments.length < 5) {
      event.preventDefault();
      const attachment: Attachment = {
        id: Date.now().toString(),
        type: 'text',
        name: `Pasted Text (${pastedText.length} chars)`,
        content: pastedText
      };
      setAttachments(prev => [...prev, attachment]);
      toast.success('Large text converted to attachment');
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments(prev => prev.filter(attachment => attachment.id !== id));
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    const kb = bytes / 1024;
    return kb > 1024 ? `${(kb / 1024).toFixed(1)}MB` : `${kb.toFixed(1)}KB`;
  };

  const handleRevertToMessage = (messageIndex: number) => {
    // Keep messages up to and including the selected user message
    const newMessages = messages.slice(0, messageIndex + 1);
    setMessages(newMessages);
    toast.success('Conversation reverted');
  };

  const saveCurrentChatToHistory = () => {
    if (messages.length > 0) {
      const firstUserMessage = messages.find(m => !m.isAI);
      const title = firstUserMessage ? 
        firstUserMessage.content.slice(0, 50) + (firstUserMessage.content.length > 50 ? '...' : '') :
        'New Chat';
      
      setChatHistory(prev => {
        if (currentChatId) {
          // Update existing chat
          return prev.map(chat => 
            chat.id === currentChatId 
              ? { ...chat, title, lastEdited: new Date(), messages: [...messages] }
              : chat
          );
        } else {
          // Create new chat
          const newChatId = Date.now().toString();
          setCurrentChatId(newChatId);
          const chatToSave = {
            id: newChatId,
            title,
            lastEdited: new Date(),
            messages: [...messages]
          };
          return [chatToSave, ...prev.slice(0, 9)]; // Keep only last 10 chats
        }
      });
    }
  };

  const startNewChat = () => {
    saveCurrentChatToHistory();
    setMessages([]);
    setAttachments([]);
    setMessage('');
    setCurrentChatId(null); // Reset current chat ID for new chat
    textareaRef.current?.focus();
    toast.success('Started new chat');
  };

  const loadChatFromHistory = (chatId: string) => {
    const chat = chatHistory.find(c => c.id === chatId);
    if (chat) {
      saveCurrentChatToHistory(); // Save current before switching
      setMessages(chat.messages);
      setCurrentChatId(chatId); // Set the loaded chat as current
      setAttachments([]); // Clear attachments when loading different chat
      setMessage('');
      setShowHistory(false);
      textareaRef.current?.focus();
    }
  };

  const formatTimeAgo = (date: Date): string => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const samplePrompts = [
    "Create a list of productivity tips",
    "Write about my latest project launch", 
    "Tell a story about a recent challenge I overcame"
  ];

  return (
    <div
      className={cn(
        "w-full bg-background h-full flex flex-col",
        "md:border-l md:border-border",
        className
      )}
    >
      {/* AI Chat Header */}
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot size={20} className="text-blue-500" />
            <h2 className="text-lg font-semibold text-foreground">AI Assistant</h2>
            <Sparkles size={16} className="text-purple-400" />
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground"
              title="Chat History"
            >
              <History size={16} />
            </button>
            <button
              onClick={startNewChat}
              className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground"
              title="New Chat"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Get help with content ideas, editing, and optimization
        </p>
      </div>

      {/* History Panel */}
      {showHistory && (
        <div className="border-b border-border bg-background/95 backdrop-blur-sm">
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-foreground">Chat History</h3>
              <button
                onClick={() => setShowHistory(false)}
                className="p-1 hover:bg-muted rounded transition-colors"
              >
                <X size={14} />
              </button>
            </div>
            
            {chatHistory.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <History size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm">No previous chats</p>
                <p className="text-xs">Start a conversation to see your history</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {chatHistory.map((chat) => (
                  <button
                    key={chat.id}
                    onClick={() => loadChatFromHistory(chat.id)}
                    className="w-full text-left p-3 hover:bg-muted rounded-lg transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {chat.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {chat.messages.length} messages • {formatTimeAgo(chat.lastEdited)}
                        </p>
                      </div>
                      <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="w-2 h-2 bg-blue-500 rounded-full" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-6">
        {messages.length === 0 ? (
          <div className="text-center text-muted-foreground">
            <Bot size={48} className="mx-auto mb-4 text-gray-600" />
            <p className="text-sm">Start a conversation with AI Assistant</p>
            <p className="text-xs mt-2">Ask for content suggestions, editing help, or writing tips</p>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div
              key={msg.id}
              className={cn(
                "flex group",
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
                <div>
                  <p className="text-sm">{msg.content}</p>
                  
                  {/* Revert button for user messages */}
                  {!msg.isAI && (
                    <div className="flex justify-end mt-2">
                      <button
                        onClick={() => handleRevertToMessage(index)}
                        className="p-1 rounded-full hover:bg-black/10 text-white/70 hover:text-white opacity-0 group-hover:opacity-100 transition-all duration-200"
                        title="Revert to this point"
                      >
                        <Undo2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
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
        <div ref={messagesEndRef} />
      </div>

      {/* Sample Prompts - Only show when no messages */}
      {messages.length === 0 && (
        <div className="border-t border-border px-4 py-3 bg-background/50">
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground mb-2">Examples</p>
            <div className="flex flex-col gap-2">
              {samplePrompts.map((prompt, index) => (
                <button
                  key={index}
                  onClick={() => handlePromptClick(prompt)}
                  className="p-2 text-left text-xs bg-muted hover:bg-muted/80 rounded-md transition-colors text-foreground"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Message Input Area - Fixed to bottom */}
      <div className="border-t border-border p-4 space-y-3 bg-background">
        {/* Attachments Display */}
        {attachments.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Attachments ({attachments.length}/5)</p>
            <div className="flex flex-wrap gap-2">
              {attachments.map((attachment) => (
                <div
                  key={attachment.id}
                  className="flex items-center gap-2 px-3 py-2 bg-blue-500/10 text-blue-600 rounded-lg text-sm border border-blue-500/20 max-w-full"
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
                    {attachment.type === 'file' ? (
                      attachment.name.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                        <Image size={14} className="flex-shrink-0" />
                      ) : (
                        <FileText size={14} className="flex-shrink-0" />
                      )
                    ) : (
                      <div className="w-3.5 h-3.5 bg-blue-500 rounded flex-shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <p className="truncate font-medium text-left" title={attachment.name}>
                        {attachment.name}
                      </p>
                      {attachment.size && (
                        <p className="text-xs text-blue-500">{formatFileSize(attachment.size)}</p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => removeAttachment(attachment.id)}
                    className="p-1 hover:bg-blue-500/20 rounded transition-colors flex-shrink-0"
                    title="Remove attachment"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Text Input */}
        <div className="flex gap-2">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            onPaste={handlePaste}
            placeholder={
              inputMode === 'audio' ? (isRecording ? "Recording..." : "Audio mode active") :
              inputMode === 'file' ? "Knowledge base mode active" :
              "Ask AI for help with your content..."
            }
            rows={3}
            className="flex-1 px-3 py-2 bg-muted rounded-lg text-sm placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            disabled={isLoading || inputMode !== 'text'}
          />
        </div>

        {/* Controls Row */}
        <div className="flex items-center justify-between">
          {/* Input Mode Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAudioToggle}
              className={cn(
                "p-2 rounded-lg transition-colors",
                inputMode === 'audio' || isRecording
                  ? "bg-red-500 text-white"
                  : "bg-muted hover:bg-muted/80 text-muted-foreground"
              )}
              title="Audio Recording"
            >
              <Mic size={16} />
            </button>
            
            <button
              onClick={handleFileUpload}
              className={cn(
                "p-2 rounded-lg transition-colors",
                inputMode === 'file'
                  ? "bg-blue-500 text-white"
                  : "bg-muted hover:bg-muted/80 text-muted-foreground"
              )}
              title="Upload Knowledge Base File"
            >
              <FileText size={16} />
            </button>
            
            <button
              onClick={handleImageUpload}
              className="p-2 rounded-lg transition-colors bg-muted hover:bg-muted/80 text-muted-foreground"
              title="Upload Image"
            >
              <Image size={16} />
            </button>

            {/* Filter Selection */}
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value as FilterType)}
              className="px-3 py-2 bg-muted rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="thread">Thread</option>
              <option value="tweet">Tweet</option>
              <option value="expose">Exposé</option>
              <option value="article">Article</option>
            </select>
          </div>

          {/* Send Button */}
          <button
            onClick={handleSendMessage}
            disabled={(!message.trim() && inputMode === 'text') || isLoading}
            className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Send message"
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.doc,.docx"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageChange}
        className="hidden"
      />
    </div>
  );
};

export default AIChatTab;