import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bot,
  FileSearch,
  Target,
  Send,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lightbulb,
  RotateCcw,
  Trash2,
  Square,
  PlusCircle,
  Copy,
  Check,
} from 'lucide-react';
import type { CandidateProfile, Opportunity } from '../types';
import {
  aiApi,
  ApiError,
  type AiChatMessageItem,
  type AiMatchAnalysisResult,
  type AiResumeAnalysisResult,
} from '../services/api';

interface AiAssistantViewProps {
  candidateProfile: CandidateProfile;
  opportunities: Opportunity[];
}

/**
 * Safe inline markdown formatter (supports **bold** and `code` without raw HTML injection).
 */
function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${key++}`} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${key++}`}
          className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[0.9em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedMessageContent({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  const flushList = (idx: number) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    if (isOrdered) {
      blocks.push(
        <ol key={`ol-${idx}`} className="list-decimal list-inside space-y-1 my-1.5">
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineFormatting(item.text)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${idx}`} className="list-disc list-inside space-y-1 my-1.5">
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineFormatting(item.text)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      flushList(idx);
      if (inCodeBlock) {
        blocks.push(
          <pre
            key={`code-${idx}`}
            className="my-2 p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] sm:text-xs font-mono overflow-x-auto border border-white/10"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    const line = rawLine.trimEnd();
    const bulletMatch = line.match(/^\s*[-*•]\s+(.+)$/);
    const orderedMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);

    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: false, text: bulletMatch[1] });
    } else if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: true, text: orderedMatch[1] });
    } else {
      flushList(idx);
      if (!line.trim()) {
        blocks.push(<div key={`sp-${idx}`} className="h-1.5" />);
      } else if (headingMatch) {
        blocks.push(
          <div key={`h-${idx}`} className="font-bold text-[#172033] dark:text-white mt-1.5 mb-0.5">
            {renderInlineFormatting(headingMatch[1])}
          </div>
        );
      } else {
        blocks.push(
          <p key={`p-${idx}`} className="leading-relaxed">
            {renderInlineFormatting(line)}
          </p>
        );
      }
    }
  });

  if (inCodeBlock && codeLines.length > 0) {
    blocks.push(
      <pre
        key="code-tail"
        className="my-2 p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] sm:text-xs font-mono overflow-x-auto border border-white/10"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
  }

  flushList(lines.length);
  return <div className="space-y-1">{blocks}</div>;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  candidateProfile,
  opportunities,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'chat' | 'resume' | 'matcher'>('chat');
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; demoMode?: boolean } | null>(null);
  const [chatDemoMode, setChatDemoMode] = useState(false);

  const greetingMessage = useMemo<AiChatMessageItem>(
    () => ({
      id: 'welcome-greeting',
      role: 'assistant',
      content: `Hello ${(candidateProfile.name || 'there').split(' ')[0]}! I am your CareerOrbit AI Copilot. Ask me about career paths, interview prep, resume improvements, or which open roles best fit your profile.`,
    }),
    [candidateProfile.name]
  );

  // Chat state
  const [messages, setMessages] = useState<AiChatMessageItem[]>([greetingMessage]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  // Resume analyzer state
  const [resumeText, setResumeText] = useState(candidateProfile.resumeText || '');
  const [targetRole, setTargetRole] = useState(
    candidateProfile.preferredRoles?.[0] || candidateProfile.headline || 'Full Stack Engineer'
  );
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [resumeResult, setResumeResult] = useState<AiResumeAnalysisResult | null>(null);

  // JD matcher state
  const [selectedOppId, setSelectedOppId] = useState(opportunities[0]?.id || '');
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<AiMatchAnalysisResult | null>(null);

  useEffect(() => {
    let active = true;
    aiApi
      .status()
      .then((status) => {
        if (active) setAiStatus(status);
      })
      .catch(() => {});

    aiApi
      .getChatHistory()
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res.messages) && res.messages.length > 0) {
          setMessages([greetingMessage, ...res.messages]);
        } else {
          setMessages([greetingMessage]);
        }
      })
      .catch(() => {
        if (active) setMessages([greetingMessage]);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [greetingMessage]);

  useEffect(() => {
    if (!resumeText && candidateProfile.resumeText) {
      setResumeText(candidateProfile.resumeText);
    }
  }, [candidateProfile.resumeText, resumeText]);

  useEffect(() => {
    if (!selectedOppId && opportunities.length > 0) {
      setSelectedOppId(opportunities[0].id);
    }
  }, [opportunities, selectedOppId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatLoading]);

  const stopStreaming = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setStreamingMsgId(null);
    setChatLoading(false);
  };

  const handleCopyMessage = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    });
  };

  const sendPrompt = async (promptText: string, isRetry = false) => {
    const trimmed = promptText.trim();
    if (!trimmed || chatLoading) return;

    const priorHistory = isRetry ? messages.slice(0, -1) : messages;
    const optimisticUserMsg: AiChatMessageItem = {
      id: `local-user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const tempAiId = `stream-ai-${Date.now()}`;
    const nextHistory = [...priorHistory, optimisticUserMsg];

    if (!isRetry) {
      setMessages(nextHistory);
      setChatInput('');
    }
    setChatError(null);
    setLastFailedPrompt(null);
    setChatLoading(true);
    setStreamingMsgId(null);

    const abortController = new AbortController();
    streamAbortRef.current = abortController;
    let streamedAny = false;

    try {
      const apiHistory = priorHistory
        .filter((m) => m.id !== 'welcome-greeting')
        .map((m) => ({ role: m.role, content: m.content }));

      let res: { reply: string; messageId?: string; createdAt?: string; demoMode?: boolean };
      try {
        res = await aiApi.chatStream(
          trimmed,
          apiHistory,
          (delta) => {
            if (!streamedAny) {
              streamedAny = true;
              setStreamingMsgId(tempAiId);
              setMessages([
                ...nextHistory,
                { id: tempAiId, role: 'assistant', content: delta },
              ]);
            } else {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempAiId ? { ...m, content: m.content + delta } : m))
              );
            }
          },
          abortController.signal
        );
      } catch (streamErr) {
        if (streamErr instanceof DOMException && streamErr.name === 'AbortError') {
          return;
        }
        // Fallback to standard JSON endpoint only if streaming handshake failed before any token arrived
        if (!streamedAny && streamErr instanceof ApiError && streamErr.code === 'STREAM_ERROR') {
          res = await aiApi.chat(trimmed, apiHistory);
        } else {
          throw streamErr;
        }
      }

      setChatDemoMode(Boolean(res.demoMode));
      const replyText = (res.reply || '').trim();
      if (!replyText) {
        throw new ApiError('CareerOrbit AI returned an empty response. Please retry.', 502, 'AI_EMPTY_RESPONSE');
      }

      setMessages([
        ...nextHistory,
        {
          id: res.messageId || `local-ai-${Date.now()}`,
          role: 'assistant',
          content: replyText,
          createdAt: res.createdAt,
        },
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (!streamedAny) {
        setMessages(nextHistory);
      }
      setLastFailedPrompt(trimmed);
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setChatError('Your session has expired. Please sign in again to continue using AI Copilot.');
        } else {
          setChatError(err.message);
        }
      } else {
        setChatError('Unable to reach CareerOrbit AI service. Please check your connection and try again.');
      }
    } finally {
      streamAbortRef.current = null;
      setStreamingMsgId(null);
      setChatLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendPrompt(chatInput);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(chatInput);
    }
  };

  const handleClearChat = async () => {
    if (clearingHistory || chatLoading) return;
    setClearingHistory(true);
    setChatError(null);
    setLastFailedPrompt(null);
    try {
      await aiApi.clearChatHistory();
      setMessages([greetingMessage]);
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : 'Could not clear chat history.');
    } finally {
      setClearingHistory(false);
    }
  };

  const handleAnalyzeResume = async () => {
    setResumeError(null);
    setResumeLoading(true);
    try {
      const res = await aiApi.analyzeResume(resumeText, targetRole);
      setResumeResult(res.analysis);
    } catch (err) {
      setResumeError(err instanceof ApiError ? err.message : 'Resume analysis failed.');
    } finally {
      setResumeLoading(false);
    }
  };

  const handleMatchJd = async () => {
    if (!selectedOppId) return;
    setMatchError(null);
    setMatchLoading(true);
    try {
      const res = await aiApi.matchResumeToJd(selectedOppId, resumeText);
      setMatchResult(res.matchAnalysis);
    } catch (err) {
      setMatchError(err instanceof ApiError ? err.message : 'JD match evaluation failed.');
    } finally {
      setMatchLoading(false);
    }
  };

  const hasSavedHistory = messages.length > 1;

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="saas-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-[#5145E5] dark:text-[#FF806F] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>CareerOrbit AI Intelligence Suite</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#172033] dark:text-[#F8FAFC]">
            AI Career Copilot &amp; Resume Intelligence
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
            Chat with your career advisor, run ATS resume audits, and evaluate exact fit against live job descriptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('chat')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              activeSubTab === 'chat'
                ? 'bg-[#5145E5] text-white dark-coral-btn'
                : 'bg-[#F7F8FF] dark:bg-[#142238] text-[#64748B] dark:text-[#94A3B8] border border-[#E7E9F4] dark:border-white/[0.09] hover:border-[#5145E5]/40 dark:hover:border-[#FF806F]/40 dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Career Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('resume')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              activeSubTab === 'resume'
                ? 'bg-[#5145E5] text-white dark-coral-btn'
                : 'bg-[#F7F8FF] dark:bg-[#142238] text-[#64748B] dark:text-[#94A3B8] border border-[#E7E9F4] dark:border-white/[0.09] hover:border-[#5145E5]/40 dark:hover:border-[#FF806F]/40 dark:hover:text-[#F8FAFC]'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>AI Resume Analyzer</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('matcher')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              activeSubTab === 'matcher'
                ? 'bg-[#5145E5] text-white dark-coral-btn'
                : 'bg-[#F7F8FF] dark:bg-[#142238] text-[#64748B] dark:text-[#94A3B8] border border-[#E7E9F4] dark:border-white/[0.09] hover:border-[#5145E5]/40 dark:hover:border-[#FF806F]/40 dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Resume-to-JD Matcher</span>
          </button>
        </div>
      </div>

      {((aiStatus && !aiStatus.configured) || chatDemoMode) && (
        <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
          <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong>Demo Mode Active:</strong> Live AI is currently unconfigured or temporarily offline, so CareerOrbit AI Copilot is responding with local guidance computed from your real profile, skills, and portal job matches.
          </div>
        </div>
      )}

      {/* 1. Career Assistant Chat */}
      {activeSubTab === 'chat' && (
        <div className="saas-card rounded-2xl p-5 flex flex-col h-[580px]">
          {/* Chat toolbar */}
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E7E9F4] dark:border-white/[0.08]">
            <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Bot className="w-4 h-4 text-[#5145E5] dark:text-[#FF806F]" />
              <span className="font-semibold text-[#172033] dark:text-[#F8FAFC]">
                CareerOrbit AI Copilot
              </span>
              {((aiStatus && !aiStatus.configured) || chatDemoMode) && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/30">
                  Demo Mode
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {hasSavedHistory && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setChatError(null);
                      setLastFailedPrompt(null);
                      setMessages([greetingMessage]);
                      inputRef.current?.focus();
                    }}
                    disabled={chatLoading}
                    title="Start a fresh conversation thread without deleting saved history"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#5145E5] dark:hover:text-[#FFA18F] hover:bg-indigo-50 dark:hover:bg-[#FF806F]/12 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>New Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleClearChat()}
                    disabled={clearingHistory || chatLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-[#FFA18F] hover:bg-rose-50 dark:hover:bg-[#FF806F]/12 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{clearingHistory ? 'Clearing...' : 'Clear History'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {historyLoading ? (
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] p-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#5145E5] dark:text-[#FF806F]" />
                <span>Loading conversation history...</span>
              </div>
            ) : (
              messages.map((m, idx) => {
                const msgKey = m.id || `msg-${idx}`;
                const isStreamingThis = m.id === streamingMsgId;
                return (
                  <div
                    key={msgKey}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`group relative max-w-[85%] sm:max-w-[80%] p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#5145E5] text-white dark:bg-gradient-to-br dark:from-[#FF806F] dark:to-[#FFA18F] dark:text-[#050B18] dark:font-medium dark:shadow-[0_10px_26px_-10px_rgba(255,128,111,0.55)] whitespace-pre-wrap'
                          : 'bg-[#F7F8FF] dark:bg-[#142238]/90 text-[#172033] dark:text-[#F8FAFC] border border-[#E7E9F4] dark:border-white/[0.09]'
                      }`}
                    >
                      {m.role === 'user' ? (
                        m.content
                      ) : (
                        <>
                          <FormattedMessageContent content={m.content} />
                          {isStreamingThis && (
                            <span
                              className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-[#5145E5] dark:bg-[#FF806F] animate-pulse"
                              aria-hidden="true"
                            />
                          )}
                          {!isStreamingThis && m.id !== 'welcome-greeting' && (
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msgKey, m.content)}
                              title="Copy response"
                              className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#5145E5] dark:hover:text-[#FFA18F] opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                              {copiedId === msgKey ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {chatLoading && !streamingMsgId && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#F7F8FF] dark:bg-[#142238]/90 border border-[#E7E9F4] dark:border-[#FF806F]/25 text-xs text-[#64748B] dark:text-[#FFA18F]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#5145E5] dark:text-[#FF806F] shrink-0" />
                  <span>CareerOrbit AI Copilot is thinking...</span>
                  <span className="inline-flex gap-0.5" aria-hidden="true">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#5145E5] dark:bg-[#FF806F] animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#5145E5] dark:bg-[#FFA18F] animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#5145E5] dark:bg-[#FF806F] animate-bounce" />
                  </span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {chatError && (
            <div
              role="alert"
              className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{chatError}</span>
              </div>
              {lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => void sendPrompt(lastFailedPrompt, true)}
                  disabled={chatLoading}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          <div className="pt-3 mt-3 border-t border-[#E7E9F4] dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {[
                'Which open internship suits my current skills best?',
                'What 2 skills should I learn this month to reach 90%+ match?',
                'Ask me 3 technical interview questions for my target role.',
                'Give me a 4-week placement roadmap & fresher salary guidance in India.',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => void sendPrompt(prompt)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F7F8FF] dark:bg-[#142238] border border-[#E7E9F4] dark:border-white/[0.09] text-[#64748B] dark:text-[#94A3B8] hover:text-[#5145E5] dark:hover:text-[#FFA18F] hover:border-[#5145E5]/40 dark:hover:border-[#FF806F]/40 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Ask CareerOrbit AI about roles, resume fixes, DSA/interview prep, or roadmaps... (Enter to send)"
                aria-label="Message AI Career Copilot"
                className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8]/70 focus:outline-none focus:border-[#5145E5] dark:focus:border-[#FF806F]/60 resize-none max-h-28"
              />
              {chatLoading ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="dark-coral-btn px-4 py-2.5 rounded-xl bg-[#5145E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* 2. Resume Analyzer */}
      {activeSubTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 saas-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#172033] dark:text-white">
              Resume Content &amp; Target Track
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5">
                Target Role
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5">
                Resume Text (synced from your profile or paste below)
              </label>
              <textarea
                rows={12}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your resume text here..."
                className="w-full p-3.5 rounded-xl text-xs font-mono bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
              />
            </div>
            {resumeError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
              >
                {resumeError}
              </div>
            )}
            <button
              type="button"
              onClick={handleAnalyzeResume}
              disabled={resumeLoading || !resumeText.trim()}
              className="dark-coral-btn w-full py-2.5 rounded-xl bg-[#5145E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              {resumeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{resumeLoading ? 'Analyzing Resume...' : 'Run CareerOrbit AI Resume Audit'}</span>
            </button>
          </div>

          <div className="lg:col-span-6 saas-card rounded-2xl p-6 space-y-5">
            {resumeResult ? (
              <>
                <div className="flex items-center justify-between pb-4 border-b border-[#E7E9F4] dark:border-white/[0.08] gap-4">
                  <div>
                    <div className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      ATS Readiness Score
                    </div>
                    <div className="text-3xl font-extrabold text-[#5145E5] dark:text-[#FF806F] tabular-nums">
                      {resumeResult.atsScore}/100
                    </div>
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-300 max-w-xs text-right">
                    {resumeResult.summary}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2">
                    Key Strengths
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#172033] dark:text-slate-300">
                    {(resumeResult.strengths || []).map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">
                    Actionable Improvements
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#172033] dark:text-slate-300">
                    {(resumeResult.improvements || []).map((imp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <span>{imp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-2">
                    Missing Keywords &amp; Suggested Career Paths
                  </h3>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {(resumeResult.missingKeywords || []).map((kw) => (
                      <span
                        key={kw}
                        className="text-xs px-2.5 py-1 rounded-lg bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#5145E5] dark:text-indigo-300 font-semibold"
                      >
                        +{kw}
                      </span>
                    ))}
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400">
                    Recommended Tracks:{' '}
                    <strong className="text-[#172033] dark:text-white">
                      {(resumeResult.suggestedCareerPaths || []).join(' · ')}
                    </strong>
                  </div>
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                <FileSearch className="w-10 h-10 text-[#64748B] dark:text-slate-500" />
                <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                  Ready for AI Resume Evaluation
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-sm">
                  Click &quot;Run CareerOrbit AI Resume Audit&quot; to receive ATS scoring, missing keywords, and bullet refinements.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Resume-to-JD Matcher */}
      {activeSubTab === 'matcher' && (
        <div className="saas-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end gap-4">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-1.5">
                Select Opportunity from Database
              </label>
              <select
                value={selectedOppId}
                onChange={(e) => setSelectedOppId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
              >
                {opportunities.map((opp) => (
                  <option key={opp.id} value={opp.id}>
                    {opp.title} — {opp.company} ({opp.type})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleMatchJd}
              disabled={matchLoading || !selectedOppId}
              className="px-6 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
            >
              {matchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
              <span>{matchLoading ? 'Evaluating Fit...' : 'Evaluate Resume vs JD'}</span>
            </button>
          </div>

          {matchError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
            >
              {matchError}
            </div>
          )}

          {matchResult && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-[#64748B] dark:text-slate-400">
                    Fit Verdict
                  </span>
                  <span className="text-lg font-extrabold text-[#5145E5] dark:text-indigo-400 tabular-nums">
                    {matchResult.estimatedMatchPercent}% — {matchResult.fitVerdict}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                    Matched Competencies
                  </div>
                  <ul className="space-y-1 text-xs text-[#172033] dark:text-slate-300">
                    {(matchResult.matchedCompetencies || []).map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">
                    Missing Skills
                  </div>
                  <ul className="space-y-1 text-xs text-[#172033] dark:text-slate-300">
                    {(matchResult.missingSkills || []).map((m, i) => (
                      <li key={i}>• {m}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 space-y-3">
                <div>
                  <div className="text-xs font-bold text-[#5145E5] dark:text-indigo-400 mb-1">
                    Tailored Cover Note
                  </div>
                  <p className="text-xs text-[#172033] dark:text-slate-300 leading-relaxed italic">
                    &quot;{matchResult.tailoredCoverNote}&quot;
                  </p>
                </div>
                <div>
                  <div className="text-xs font-bold text-[#06B6D4] mb-1">Upskilling Action Plan</div>
                  <ul className="space-y-1 text-xs text-[#172033] dark:text-slate-300">
                    {(matchResult.upskillingPlan || []).map((step, i) => (
                      <li key={i}>
                        {i + 1}. {step}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
