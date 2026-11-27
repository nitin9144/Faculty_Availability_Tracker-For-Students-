import { useRef, useState } from 'react';
import { ArrowLeft, Bot, Plus, Send, Sparkles, UserRound } from 'lucide-react';

interface ChatMessage {
  id: number;
  role: 'assistant' | 'user';
  text: string;
}

interface AIChatbotProps {
  onBack: () => void;
}

const welcomeMessage: ChatMessage = {
  id: 1,
  role: 'assistant',
  text: "Hello! I'm the VIPS student assistant. I can help you get started with the Faculty Availability Tracker. What would you like to know?",
};

const suggestions = [
  'How do I find an available professor?',
  'How do notifications work?',
  'What can I do in the Faculty Tracker?',
];

function getDemoReply(message: string) {
  const query = message.toLowerCase();

  if (query.includes('notification') || query.includes('notify')) {
    return 'To set an availability notification, open a faculty member’s card in the Faculty Tracker and choose “Notify Me.” You’ll need to be signed in with your student account.';
  }
  if (query.includes('available') || query.includes('find') || query.includes('professor')) {
    return 'Open the Faculty Tracker to browse faculty availability. You can search by name, filter by department, and choose a status to narrow down the list.';
  }
  if (query.includes('tracker') || query.includes('what can')) {
    return 'The Faculty Tracker lets students browse faculty profiles, check availability and location, filter by department or status, and request a notification when a faculty member becomes available.';
  }
  if (query.includes('hello') || query.includes('hi')) {
    return 'Hi there! Ask me about finding faculty, checking availability, or setting notifications.';
  }

  return 'I’m a frontend demo assistant, so I can’t look up live information yet. Try asking how to find an available professor, set a notification, or use the Faculty Tracker.';
}

export function AIChatbot({ onBack }: AIChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [draft, setDraft] = useState('');
  const nextMessageId = useRef(2);

  const sendMessage = (message = draft) => {
    const text = message.trim();
    if (!text) return;

    const userMessage: ChatMessage = { id: nextMessageId.current++, role: 'user', text };
    const assistantMessage: ChatMessage = {
      id: nextMessageId.current++,
      role: 'assistant',
      text: getDemoReply(text),
    };

    setMessages((current) => [...current, userMessage, assistantMessage]);
    setDraft('');
  };

  const startNewChat = () => {
    setMessages([welcomeMessage]);
    setDraft('');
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
            <p className="text-sm font-semibold">Frontend preview</p>
            <p className="mt-1 text-xs leading-relaxed text-red-100">
              Replies are demo responses. This chatbot is not connected to an AI service.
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
                <p className="text-xs text-gray-500">VIPS student assistant · Demo mode</p>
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

            {messages.length === 1 && (
              <div className="ml-12 flex max-w-2xl flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => sendMessage(suggestion)}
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
              sendMessage();
            }}
            className="border-t border-red-100 bg-white p-4 sm:px-6 sm:py-5"
          >
            <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50/50 p-2 pl-4 transition focus-within:border-red-400 focus-within:ring-2 focus-within:ring-red-100">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask the VIPS assistant..."
                aria-label="Message the VIPS assistant"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-xs text-gray-400">
              Demo interface · No messages are sent to a server
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
