/**
 * Perplexity-Style AI Search Assistant
 *
 * Features:
 * - Dark theme with deep navy background
 * - Real-time search with Web Search Agent
 * - Inline citations linked to sources
 * - Collapsible source panel
 * - Follow-up question suggestions
 * - Conversation memory for contextual queries
 */

import { useState, useRef, useEffect } from 'react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Search,
  Send,
  Loader2,
  Copy,
  CheckCircle,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Globe,
  RotateCcw
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Agent ID from orchestrator
const WEB_SEARCH_AGENT_ID = "6969eeee9ea90559bbf3e1fb"

// TypeScript interfaces from actual_test_response
interface Source {
  id: number
  title: string
  url: string
  snippet: string
}

interface SearchResult {
  answer: string
  sources: Source[]
  follow_up_questions: string[]
  search_query_used: string
}

interface SearchResponse extends NormalizedAgentResponse {
  result: SearchResult
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  response?: SearchResponse
  timestamp: string
}

// Generate unique session ID for conversation continuity
function generateSessionId(): string {
  return `search-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

// Component for rendering answer with inline citations
function AnswerWithCitations({
  answer,
  onCitationClick
}: {
  answer: string
  onCitationClick: (citationId: number) => void
}) {
  // Parse answer text and convert [1][2] citations to clickable badges
  const parts = answer.split(/(\[\d+\])/g)

  return (
    <div className="text-gray-200 leading-relaxed space-y-3">
      {parts.map((part, index) => {
        const citationMatch = part.match(/\[(\d+)\]/)
        if (citationMatch) {
          const citationId = parseInt(citationMatch[1])
          return (
            <button
              key={index}
              onClick={() => onCitationClick(citationId)}
              className="inline-flex items-center justify-center w-5 h-5 text-xs font-semibold text-cyan-400 bg-cyan-950 border border-cyan-700 rounded hover:bg-cyan-900 hover:border-cyan-500 transition-colors mx-0.5 align-super"
            >
              {citationId}
            </button>
          )
        }
        return <span key={index}>{part}</span>
      })}
    </div>
  )
}

// Source card component
function SourceCard({
  source,
  isHighlighted,
  onClick
}: {
  source: Source
  isHighlighted: boolean
  onClick: () => void
}) {
  return (
    <Card
      className={cn(
        "cursor-pointer transition-all duration-200 border",
        isHighlighted
          ? "bg-cyan-950 border-cyan-600 shadow-lg shadow-cyan-900/50"
          : "bg-slate-800/50 border-slate-700 hover:border-slate-600 hover:bg-slate-800"
      )}
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <Badge
            variant="outline"
            className={cn(
              "text-xs font-bold",
              isHighlighted
                ? "bg-cyan-600 text-white border-cyan-400"
                : "bg-slate-700 text-cyan-400 border-slate-600"
            )}
          >
            {source.id}
          </Badge>
        </div>
        <CardTitle className="text-sm font-semibold text-gray-100 line-clamp-2">
          {source.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <p className="text-xs text-gray-400 line-clamp-2 mb-3">
          {source.snippet}
        </p>
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          <Globe className="h-3 w-3" />
          <span className="truncate max-w-[200px]">{source.url}</span>
          <ExternalLink className="h-3 w-3 flex-shrink-0" />
        </a>
      </CardContent>
    </Card>
  )
}

// Follow-up question chip
function FollowUpChip({
  question,
  onClick
}: {
  question: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 px-4 py-2 text-sm text-gray-200 bg-slate-800 border border-slate-700 rounded-full hover:bg-slate-700 hover:border-slate-600 transition-all duration-200 group"
    >
      <span>{question}</span>
      <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-cyan-400 transition-colors" />
    </button>
  )
}

// Loading skeleton for response
function ResponseSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-4 w-full bg-slate-700" />
      <Skeleton className="h-4 w-5/6 bg-slate-700" />
      <Skeleton className="h-4 w-4/6 bg-slate-700" />
      <Skeleton className="h-4 w-full bg-slate-700" />
      <Skeleton className="h-4 w-3/6 bg-slate-700" />
    </div>
  )
}

// Empty state component
function EmptyState({ onExampleClick }: { onExampleClick: (query: string) => void }) {
  const exampleQueries = [
    "What are the latest developments in quantum computing?",
    "How does blockchain technology work?",
    "What is the impact of AI on healthcare?"
  ]

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="mb-6 relative">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full blur-2xl opacity-20 animate-pulse"></div>
        <Sparkles className="h-16 w-16 text-cyan-400 relative z-10" />
      </div>
      <h1 className="text-4xl font-bold text-white mb-3">
        Ask me anything
      </h1>
      <p className="text-lg text-gray-400 mb-8 max-w-md">
        Get comprehensive answers with sources from across the web
      </p>
      <div className="flex flex-col gap-3 w-full max-w-md">
        {exampleQueries.map((query, index) => (
          <button
            key={index}
            onClick={() => onExampleClick(query)}
            className="text-left px-4 py-3 text-sm text-gray-300 bg-slate-800/50 border border-slate-700 rounded-lg hover:bg-slate-800 hover:border-slate-600 transition-all duration-200"
          >
            {query}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId] = useState(generateSessionId())
  const [sourcesPanelOpen, setSourcesPanelOpen] = useState(true)
  const [highlightedCitation, setHighlightedCitation] = useState<number | null>(null)
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollElement = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollElement) {
        scrollElement.scrollTop = scrollElement.scrollHeight
      }
    }
  }, [messages])

  const handleSearch = async (query: string) => {
    if (!query.trim() || loading) return

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toISOString()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      const result = await callAIAgent(query, WEB_SEARCH_AGENT_ID, {
        session_id: sessionId
      })

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: result.response.result?.answer || 'No response available',
        response: result.response as SearchResponse,
        timestamp: new Date().toISOString()
      }

      setMessages(prev => [...prev, assistantMessage])
    } catch (error) {
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Sorry, I encountered an error while searching. Please try again.',
        timestamp: new Date().toISOString()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const handleCopyResponse = (messageId: string, content: string) => {
    navigator.clipboard.writeText(content)
    setCopiedMessageId(messageId)
    setTimeout(() => setCopiedMessageId(null), 2000)
  }

  const handleNewSearch = () => {
    setMessages([])
    setInput('')
    setHighlightedCitation(null)
    inputRef.current?.focus()
  }

  const handleCitationClick = (citationId: number) => {
    setHighlightedCitation(citationId)
    setSourcesPanelOpen(true)
    // Auto-clear highlight after 3 seconds
    setTimeout(() => setHighlightedCitation(null), 3000)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-slate-900/95 backdrop-blur-sm border-b border-slate-800">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg">
              <Search className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-white">AI Search</h1>
          </div>
          {messages.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleNewSearch}
              className="border-slate-700 text-gray-300 hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              New Search
            </Button>
          )}
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Conversation area */}
        <div className={cn(
          "flex-1 flex flex-col transition-all duration-300",
          sourcesPanelOpen && messages.some(m => m.response?.result?.sources?.length) ? "mr-0" : "mr-0"
        )}>
          <ScrollArea ref={scrollAreaRef} className="flex-1 px-4">
            <div className="container mx-auto max-w-4xl py-8">
              {messages.length === 0 ? (
                <EmptyState onExampleClick={(query) => handleSearch(query)} />
              ) : (
                <div className="space-y-6">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={cn(
                        "flex gap-4",
                        message.role === 'user' ? "justify-end" : "justify-start"
                      )}
                    >
                      {message.role === 'user' ? (
                        <div className="max-w-[80%] bg-cyan-600 text-white px-6 py-3 rounded-2xl rounded-tr-sm">
                          <p className="text-sm">{message.content}</p>
                        </div>
                      ) : (
                        <div className="max-w-full w-full">
                          <Card className="bg-slate-800/50 border-slate-700">
                            <CardHeader className="pb-3">
                              <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2">
                                  <div className="p-1.5 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-md">
                                    <Sparkles className="h-4 w-4 text-white" />
                                  </div>
                                  <CardTitle className="text-sm font-semibold text-gray-300">
                                    AI Answer
                                  </CardTitle>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleCopyResponse(message.id, message.content)}
                                  className="h-8 text-gray-400 hover:text-white"
                                >
                                  {copiedMessageId === message.id ? (
                                    <>
                                      <CheckCircle className="h-4 w-4 mr-1 text-green-400" />
                                      <span className="text-xs">Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-4 w-4 mr-1" />
                                      <span className="text-xs">Copy</span>
                                    </>
                                  )}
                                </Button>
                              </div>
                              {message.response?.result?.search_query_used && (
                                <CardDescription className="text-xs text-gray-500 mt-2">
                                  Search query: "{message.response.result.search_query_used}"
                                </CardDescription>
                              )}
                            </CardHeader>
                            <CardContent>
                              <AnswerWithCitations
                                answer={message.content}
                                onCitationClick={handleCitationClick}
                              />

                              {/* Follow-up questions */}
                              {message.response?.result?.follow_up_questions &&
                               message.response.result.follow_up_questions.length > 0 && (
                                <div className="mt-6 pt-4 border-t border-slate-700">
                                  <p className="text-xs font-semibold text-gray-400 mb-3">
                                    Related questions
                                  </p>
                                  <div className="flex flex-wrap gap-2">
                                    {message.response.result.follow_up_questions.map((question, idx) => (
                                      <FollowUpChip
                                        key={idx}
                                        question={question}
                                        onClick={() => handleSearch(question)}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                            </CardContent>
                          </Card>

                          {/* Sources preview (inline) */}
                          {message.response?.result?.sources &&
                           message.response.result.sources.length > 0 && (
                            <div className="mt-4 flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSourcesPanelOpen(!sourcesPanelOpen)}
                                className="text-cyan-400 hover:text-cyan-300 hover:bg-slate-800"
                              >
                                {sourcesPanelOpen ? (
                                  <>
                                    <ChevronLeft className="h-4 w-4 mr-1" />
                                    Hide sources
                                  </>
                                ) : (
                                  <>
                                    <ChevronRight className="h-4 w-4 mr-1" />
                                    Show sources
                                  </>
                                )}
                              </Button>
                              <span className="text-xs text-gray-500">
                                {message.response.result.sources.length} sources
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Loading state */}
                  {loading && (
                    <div className="flex justify-start">
                      <Card className="bg-slate-800/50 border-slate-700 w-full max-w-full">
                        <CardHeader className="pb-3">
                          <div className="flex items-center gap-2">
                            <Loader2 className="h-4 w-4 text-cyan-400 animate-spin" />
                            <CardTitle className="text-sm font-semibold text-gray-300">
                              Searching the web...
                            </CardTitle>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <ResponseSkeleton />
                        </CardContent>
                      </Card>
                    </div>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Search input bar */}
          <div className="border-t border-slate-800 bg-slate-900/95 backdrop-blur-sm p-4">
            <div className="container mx-auto max-w-4xl">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSearch(input)
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <Input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask anything..."
                    disabled={loading}
                    className="h-12 pl-12 pr-4 bg-slate-800 border-slate-700 text-white placeholder:text-gray-500 focus:border-cyan-600 focus:ring-cyan-600"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading || !input.trim()}
                  size="lg"
                  className="h-12 px-6 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white"
                >
                  {loading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-5 w-5 mr-2" />
                      Search
                    </>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>

        {/* Sources sidebar */}
        {sourcesPanelOpen && messages.some(m => m.response?.result?.sources?.length) && (
          <>
            <Separator orientation="vertical" className="bg-slate-800" />
            <div className="w-80 border-l border-slate-800 bg-slate-900/50 flex flex-col">
              <div className="p-4 border-b border-slate-800">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">Sources</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSourcesPanelOpen(false)}
                    className="h-8 w-8 p-0 text-gray-400 hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <ScrollArea className="flex-1 p-4">
                <div className="space-y-3">
                  {messages
                    .filter(m => m.response?.result?.sources?.length)
                    .reverse()
                    .map(message => (
                      <div key={message.id}>
                        {message.response?.result?.sources.map(source => (
                          <div key={source.id} className="mb-3">
                            <SourceCard
                              source={source}
                              isHighlighted={highlightedCitation === source.id}
                              onClick={() => handleCitationClick(source.id)}
                            />
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              </ScrollArea>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
