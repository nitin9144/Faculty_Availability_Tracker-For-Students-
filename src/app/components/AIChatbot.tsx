import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, Plus, Send, Sparkles, Trash2, UserRound } from 'lucide-react';
import { api, type StoredChatConversation } from '../lib/api';

interface ChatMessage {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  isError?: boolean;
}

interface AIChatbotProps {
  accessToken: string;
  onBack: () => void;
}

interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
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

function toConversation(stored: StoredChatConversation): ChatConversation {
  return {
    id: stored.id,
    title: stored.title,
    messages: [
      welcomeMessage,
      ...stored.messages.map((message, index) => ({
        id: index + 2,
        role: message.role,
        text: message.content,
      })),
    ],
  };
}

export function AIChatbot({ accessToken, onBack }: AIChatbotProps) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sendingConversationIds, setSendingConversationIds] = useState<Set<string>>(() => new Set());
  const [deletingConversationIds, setDeletingConversationIds] = useState<Set<string>>(() => new Set());
  const [streamingStatuses, setStreamingStatuses] = useState<Record<string, string>>({});
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const nextMessageId = useRef(2);
  const loadedToken = useRef<string | null>(null);
  const activeConversation =
    conversations.find((conversation) => conversation.id === activeConversationId) ?? null;
  const messages = activeConversation?.messages ?? [];
  const isSending = activeConversation ? sendingConversationIds.has(activeConversation.id) : false;
  const streamingStatus = activeConversation ? streamingStatuses[activeConversation.id] : undefined;

  useEffect(() => {
    if (loadedToken.current === accessToken) return;
    loadedToken.current = accessToken;
    let cancelled = false;

    const loadSessions = async () => {
      setIsLoadingSessions(true);
      setSessionError('');
      try {
        let stored = await api.chat.listSessions(accessToken);
        if (stored.length === 0) {
          stored = [await api.chat.createSession(accessToken)];
        }
        if (cancelled) return;

        const loadedConversations = stored.map(toConversation);
        const largestMessageId = loadedConversations.reduce(
          (largest, conversation) =>
            Math.max(largest, ...conversation.messages.map((message) => message.id)),
          1,
        );
        nextMessageId.current = largestMessageId + 1;
        setConversations(loadedConversations);
        setActiveConversationId(loadedConversations[0]?.id ?? null);
      } catch (error) {
        console.error('Failed to load saved chatbot conversations:', error);
        if (!cancelled) {
          setSessionError('Could not load your saved conversations. Please try again.');
        }
      } finally {
        if (!cancelled) setIsLoadingSessions(false);
      }
    };

    void loadSessions();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const sendMessage = async (message = draft) => {
    const text = message.trim();
    if (!activeConversation || !text || sendingConversationIds.has(activeConversation.id)) return;

    const conversationId = activeConversation.id;
    const isFirstMessage = !activeConversation.messages.some((previous) => previous.role === 'user');
    const userMessage: ChatMessage = { id: nextMessageId.current++, role: 'user', text };
    const assistantMessageId = nextMessageId.current++;
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              title: isFirstMessage ? text.slice(0, 40) : conversation.title,
              messages: [...conversation.messages, userMessage, {
                id: assistantMessageId,
                role: 'assistant',
                text: '',
              }],
            }
          : conversation,
      ),
    );
    setDraft('');
    setSendingConversationIds((current) => new Set(current).add(conversationId));
    setStreamingStatuses((current) => ({ ...current, [conversationId]: 'Sending your question...' }));

    try {
      await api.chat.saveMessage(accessToken, conversationId, 'user', text);
      setStreamingStatuses((current) => ({ ...current, [conversationId]: 'Starting the assistant...' }));
      const { reply } = await api.chat.send(conversationId, text, accessToken, (event) => {
        if (event.type === 'status') {
          setStreamingStatuses((current) => ({ ...current, [conversationId]: event.message }));
        } else if (event.type === 'token') {
          setStreamingStatuses((current) => ({ ...current, [conversationId]: 'Writing a reply...' }));
          setConversations((current) =>
            current.map((conversation) =>
              conversation.id === conversationId
                ? {
                    ...conversation,
                    messages: conversation.messages.map((item) =>
                      item.id === assistantMessageId
                        ? { ...item, text: item.text + event.content }
                        : item,
                    ),
                  }
                : conversation,
            ),
          );
        } else {
          setConversations((current) =>
            current.map((conversation) =>
              conversation.id === conversationId
                ? {
                    ...conversation,
                    messages: conversation.messages.map((item) =>
                      item.id === assistantMessageId ? { ...item, text: event.reply } : item,
                    ),
                  }
                : conversation,
            ),
          );
        }
      });
      await api.chat.saveMessage(accessToken, conversationId, 'assistant', reply);
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: conversation.messages.map((item) =>
                  item.id === assistantMessageId ? { ...item, text: reply } : item,
                ),
              }
            : conversation,
        ),
      );
    } catch (error) {
      console.error('Failed to send chatbot message:', error);
      const errorMessage: ChatMessage = {
        id: nextMessageId.current++,
        role: 'assistant',
        text: 'I could not connect to the assistant just now. Please try again.',
        isError: true,
      };
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: conversation.messages.map((item) =>
                  item.id === assistantMessageId ? errorMessage : item,
                ),
              }
            : conversation,
        ),
      );
    } finally {
      setSendingConversationIds((current) => {
        const remaining = new Set(current);
        remaining.delete(conversationId);
        return remaining;
      });
      setStreamingStatuses((current) => {
        const remaining = { ...current };
        delete remaining[conversationId];
        return remaining;
      });
    }
  };

  const startNewChat = async () => {
    if (isCreatingSession) return;
    setIsCreatingSession(true);
    setSessionError('');
    try {
      const stored = await api.chat.createSession(accessToken);
      const conversation = toConversation(stored);
      setConversations((current) => [conversation, ...current]);
      setActiveConversationId(conversation.id);
      setDraft('');
    } catch (error) {
      console.error('Failed to create chatbot conversation:', error);
      setSessionError('Could not create a conversation. Please try again.');
    } finally {
      setIsCreatingSession(false);
    }
  };

  const deleteConversation = async (conversation: ChatConversation) => {
    if (sendingConversationIds.has(conversation.id) || deletingConversationIds.has(conversation.id)) return;
    if (!window.confirm(`Delete "${conversation.title}" and all its messages? This cannot be undone.`)) return;

    setDeletingConversationIds((current) => new Set(current).add(conversation.id));
    setSessionError('');
    try {
      await api.chat.deleteSession(accessToken, conversation.id);
      const remaining = conversations.filter((item) => item.id !== conversation.id);
      setConversations(remaining);

      if (activeConversationId === conversation.id) {
        if (remaining.length > 0) {
          setActiveConversationId(remaining[0].id);
        } else {
          const replacement = toConversation(await api.chat.createSession(accessToken));
          setConversations([replacement]);
          setActiveConversationId(replacement.id);
        }
      }
    } catch (error) {
      console.error('Failed to delete chatbot conversation:', error);
      setSessionError('Could not delete the conversation. Please try again.');
    } finally {
      setDeletingConversationIds((current) => {
        const remaining = new Set(current);
        remaining.delete(conversation.id);
        return remaining;
      });
    }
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
            onClick={() => void startNewChat()}
            disabled={isLoadingSessions || isCreatingSession}
            className="flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-3 text-sm font-medium transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New conversation
          </button>

          <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Conversations">
            {conversations.map((conversation) => {
              const isActive = conversation.id === activeConversationId;
              const isDeleting = deletingConversationIds.has(conversation.id);
              const isConversationSending = sendingConversationIds.has(conversation.id);
              return (
                <div
                  key={conversation.id}
                  className={`flex items-center gap-1 rounded-lg ${
                    isActive ? 'bg-white/20 font-medium' : 'hover:bg-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(conversation.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm"
                  >
                    {conversation.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteConversation(conversation)}
                    disabled={isDeleting || isConversationSending}
                    aria-label={`Delete conversation: ${conversation.title}`}
                    title="Delete conversation"
                    className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-red-100 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </nav>

          <div className="mt-4 rounded-xl border border-white/15 bg-white/10 p-4">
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
              onClick={() => void startNewChat()}
              disabled={isLoadingSessions || isCreatingSession}
              className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50 md:hidden"
            >
              New chat
            </button>
          </header>

          <nav className="flex gap-2 overflow-x-auto border-b border-red-100 bg-white p-2 md:hidden" aria-label="Conversations">
            {conversations.map((conversation) => {
              const isActive = conversation.id === activeConversationId;
              const isDeleting = deletingConversationIds.has(conversation.id);
              const isConversationSending = sendingConversationIds.has(conversation.id);
              return (
                <div
                  key={conversation.id}
                  className={`flex max-w-52 shrink-0 items-center gap-1 rounded-lg ${
                    isActive ? 'bg-red-100 text-red-800' : 'text-gray-600 hover:bg-red-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(conversation.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className="min-w-0 flex-1 truncate px-3 py-2 text-left text-xs font-medium"
                  >
                    {conversation.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteConversation(conversation)}
                    disabled={isDeleting || isConversationSending}
                    aria-label={`Delete conversation: ${conversation.title}`}
                    title="Delete conversation"
                    className="mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-red-700 transition hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </nav>

          <div className="flex-1 space-y-5 overflow-y-auto bg-gradient-to-b from-white to-red-50/40 px-4 py-6 sm:px-8">
            {isLoadingSessions && (
              <div className="ml-12 text-sm text-gray-500" role="status">
                Loading your conversations...
              </div>
            )}

            {sessionError && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
                {sessionError}
              </div>
            )}

            {messages.filter((message) => message.role === 'user' || message.text).map((message) => (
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
                {streamingStatus ?? 'Working on your response...'}
              </div>
            )}

            {activeConversation && messages.length === 1 && (
              <div className="ml-12 flex max-w-2xl flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={isSending || isLoadingSessions}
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
                disabled={isSending || isLoadingSessions || !activeConversation}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400"
              />
              <button
                type="submit"
                disabled={!draft.trim() || isSending || isLoadingSessions || !activeConversation}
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
