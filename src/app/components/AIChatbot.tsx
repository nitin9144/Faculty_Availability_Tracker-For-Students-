import { useRef, useState } from 'react';
import { ArrowLeft, Bot, Plus, Send, Sparkles, UserRound } from 'lucide-react';
import { api, type ChatRequestMessage } from '../lib/api';

interface ChatMessage {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  isError?: boolean;
}

interface AIChatbotProps {
  onBack: () => void;
}

const welcomeMessage: ChatMessage = {
  id: 1,
  role: 'assistant',
  text: "Hello! I'm the VIPS faculty availability assistant. Ask me about a faculty member's timetable or available times.",
};

const suggestions = [
  'When is Dr. Ravi Kiran available today?',
  'Which teacher can help me with DSA?',
  'What are the free slots tomorrow?',
];

export function AIChatbot({ onBack }: AIChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const nextMessageId = useRef(2);
  const conversationId = useRef(0);

  const sendMessage = async (message = draft) => {
    const text = message.trim();
    if (!text || isSending) return;

    const userMessage: ChatMessage = { id: nextMessageId.current++, role: 'user', text };
    const activeConversationId = conversationId.current;
    const chatHistory: ChatRequestMessage[] = [
      ...messages
        .filter((previous) => previous.id !== welcomeMessage.id && !previous.isError)
        .map(({ role, text: content }) => ({ role, content })),
      { role: 'user', content: text },
    ];

    setMessages((current) => [...current, userMessage]);
    setDraft('');
    setIsSending(true);

    try {
      const { reply } = await api.chat.send(chatHistory);
      if (conversationId.current === activeConversationId) {
        setMessages((current) => [
          ...current,
          { id: nextMessageId.current++, role: 'assistant', text: reply },
        ]);
      }
    } catch (error) {
      console.error('Failed to send chatbot message:', error);
      if (conversationId.current === activeConversationId) {
        setMessages((current) => [
          ...current,
          {
            id: nextMessageId.current++,
            role: 'assistant',
            text: 'I could not connect to the assistant just now. Please try again.',
            isError: true,
          },
        ]);
      }
    } finally {
      if (conversationId.current === activeConversationId) {
        setIsSending(false);
      }
    }
  };

  const startNewChat = () => {
    conversationId.current += 1;
    setMessages([welcomeMessage]);
    setDraft('');
    setIsSending(false);
  };

  return (
    <main className="min-h-[calc(100vh-7rem)] bg-gradient-to-br from-red-50 via-white to-rose-50 px-4 py-8 sm:px-6">
      <div className="mx-auto flex min-h-[min(760px,calc(100vh-11rem))] max-w-6xl overflow-hidden rounded-2xl border border-red-100 bg-white shadow-xl shadow-red-950/5">
        <aside className="hidden w-72 flex-col bg-gradient-to-b from-red-800 to-red-700 p-5 text-white md:flex">
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="font-semibold">VIPS Assistant</p>
              <p className="text-xs text-red-100">Student help desk</p>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewChat}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-3 text-sm font-medium transition hover:bg-white/20"
          >
            <Plus className="h-4 w-4" />
            New conversation
          </button>

          <div className="mt-auto rounded-xl border border-white/15 bg-white/10 p-4">
            <p className="text-sm font-semibold">Faculty availability</p>
            <p className="mt-1 text-xs leading-relaxed text-red-100">
              Ask about faculty timetables, subjects, and available times.
            </p>
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-red-100 bg-white px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Faculty Tracker"
                className="rounded-lg p-2 text-red-700 transition hover:bg-red-50"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-700">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-semibold text-gray-900">AI Chatbot</h1>
                <p className="text-xs text-gray-500">VIPS faculty availability assistant</p>
              </div>
            </div>
            <button
              type="button"
              onClick={startNewChat}
              className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 md:hidden"
            >
              New chat
            </button>
          </header>

          <div className="flex-1 space-y-5 overflow-y-auto bg-gradient-to-b from-white to-red-50/40 px-4 py-6 sm:px-8">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {message.role === 'assistant' && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
                    <Bot className="h-5 w-5" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                    message.role === 'user'
                      ? 'rounded-br-md bg-red-700 text-white'
                      : message.isError
                        ? 'rounded-bl-md border border-amber-200 bg-amber-50 text-amber-900 shadow-sm'
                        : 'rounded-bl-md border border-red-100 bg-white text-gray-700 shadow-sm'
                  }`}
                >
                  {message.text}
                </div>
                {message.role === 'user' && (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 text-red-700">
                    <UserRound className="h-5 w-5" />
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="ml-12 text-sm text-gray-500" role="status">
                Checking faculty information...
              </div>
            )}

            {messages.length === 1 && (
              <div className="ml-12 flex max-w-2xl flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={isSending}
                    className="rounded-full border border-red-200 bg-white px-3 py-2 text-left text-xs text-red-800 transition hover:border-red-400 hover:bg-red-50 sm:text-sm"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
            className="border-t border-red-100 bg-white p-4 sm:px-6 sm:py-5"
          >
            <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50/50 p-2 pl-4 transition focus-within:border-red-400 focus-within:ring-2 focus-within:ring-red-100">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask the VIPS assistant..."
                aria-label="Message the VIPS assistant"
                disabled={isSending}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400"
              />
              <button
                type="submit"
                disabled={!draft.trim() || isSending}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-xs text-gray-400">
              Messages are sent to the faculty availability assistant.
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
