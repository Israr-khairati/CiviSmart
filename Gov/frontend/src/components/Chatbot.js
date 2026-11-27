import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Send, X } from 'lucide-react';

const Chatbot = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { text: t('chatbot_greeting'), isBot: true },
  ]);
  const [input, setInput] = useState('');
  const [socket, setSocket] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const currentStreamId = useRef(null);

  useEffect(() => {
    const newSocket = io('http://localhost:5005');
    setSocket(newSocket);

    newSocket.on('chatbot_response', (data) => {
      setIsLoading(false);
      setMessages((prev) => [...prev, { text: data.text, isBot: true }]);
    });

    newSocket.on('chatbot_chunk', (data) => {
      setIsLoading(false);
      const { text, interactionId } = data;

      setMessages((prev) => {
        const lastMsg = prev[prev.length - 1];

        if (lastMsg && lastMsg.isBot && currentStreamId.current === interactionId) {
          const updatedMessages = [...prev];
          updatedMessages[updatedMessages.length - 1] = {
            ...lastMsg,
            text: lastMsg.text + text,
          };
          return updatedMessages;
        }
        currentStreamId.current = interactionId;
        return [...prev, { text, isBot: true, interactionId }];
      });
    });

    newSocket.on('chatbot_response_complete', () => {
      currentStreamId.current = null;
      setIsLoading(false);
    });

    return () => newSocket.close();
  }, []);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].isBot
        ? [{ text: t('chatbot_greeting'), isBot: true }]
        : prev
    );
  }, [t]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;

    const userMessage = { text: input, isBot: false };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    if (socket) {
      const userInfo = localStorage.getItem('userInfo')
        ? JSON.parse(localStorage.getItem('userInfo'))
        : null;
      socket.emit('chatbot_query', {
        query: input,
        userId: userInfo ? userInfo._id : 'anonymous',
        context: `The user is currently on the ${window.location.pathname} page. User role: ${
          userInfo ? userInfo.role || userInfo.userType : 'unknown'
        }.`,
      });
    }

    setInput('');
  };

  return (
    <div style={{ position: 'fixed', bottom: '20px', right: '20px', zIndex: 1000 }}>
      <style>{`
        .cs-chat-panel {
          width: min(360px, calc(100vw - 32px));
          height: 480px;
          background-color: var(--bg-surface);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-xl);
          box-shadow: var(--shadow-lg);
          display: flex;
          flex-direction: column;
          margin-bottom: 12px;
          overflow: hidden;
          animation: cs-chat-open var(--duration-menu) var(--ease-out);
        }
        .cs-chat-toggle {
          height: 44px;
          padding: 0 16px;
          border-radius: var(--radius-md);
          background-color: var(--text-primary);
          color: var(--bg-surface);
          border: 1px solid var(--text-primary);
          box-shadow: var(--shadow-md);
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          font-weight: 500;
          transition:
            background-color var(--duration-fast) var(--ease-out),
            transform var(--duration-fast) var(--ease-out);
        }
        .cs-chat-toggle:hover {
          background-color: #292b30;
        }
        .cs-chat-toggle:active {
          transform: scale(0.98);
        }
        .cs-chat-close {
          width: 28px;
          height: 28px;
          border-radius: var(--radius-sm);
          border: none;
          background-color: transparent;
          color: var(--text-muted);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);
        }
        .cs-chat-close:hover {
          background-color: var(--bg-raised);
          color: var(--text-primary);
        }
        .cs-chat-send {
          width: 36px;
          height: 36px;
          border-radius: var(--radius-md);
          border: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition:
            background-color var(--duration-fast) var(--ease-out),
            transform var(--duration-fast) var(--ease-out);
        }
        .cs-chat-send:active:not(:disabled) {
          transform: scale(0.98);
        }
        @keyframes cs-chat-open {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>

      {isOpen && (
        <div className="cs-chat-panel" role="dialog" aria-label={t('chatbot_title')}>
          <div
            style={{
              padding: '12px 16px',
              backgroundColor: 'var(--bg-surface)',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageSquare size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
              <h3 style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
                {t('chatbot_title')}
              </h3>
            </div>
            <button
              type="button"
              className="cs-chat-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close help assistant"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          <div
            style={{
              flex: 1,
              padding: '16px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              backgroundColor: 'var(--bg-page)',
            }}
          >
            {messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  alignSelf: msg.isBot ? 'flex-start' : 'flex-end',
                  backgroundColor: msg.isBot ? 'var(--bg-surface)' : 'var(--accent)',
                  color: msg.isBot ? 'var(--text-primary)' : '#ffffff',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-lg)',
                  maxWidth: '86%',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  border: msg.isBot ? '1px solid var(--border)' : 'none',
                  overflowWrap: 'break-word',
                }}
              >
                {msg.isBot ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      p: ({ node, ...props }) => (
                        <p style={{ margin: '0 0 8px 0' }} {...props} />
                      ),
                      ul: ({ node, ...props }) => (
                        <ul style={{ margin: '0 0 8px 0', paddingLeft: '18px' }} {...props} />
                      ),
                      ol: ({ node, ...props }) => (
                        <ol style={{ margin: '0 0 8px 0', paddingLeft: '18px' }} {...props} />
                      ),
                      li: ({ node, ...props }) => (
                        <li style={{ margin: '4px 0' }} {...props} />
                      ),
                      code: ({ node, inline, ...props }) =>
                        inline ? (
                          <code
                            style={{
                              backgroundColor: 'var(--bg-raised)',
                              padding: '2px 4px',
                              borderRadius: '4px',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '12px',
                            }}
                            {...props}
                          />
                        ) : (
                          <pre
                            style={{
                              backgroundColor: 'var(--bg-raised)',
                              padding: '8px',
                              borderRadius: '6px',
                              overflowX: 'auto',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '12px',
                            }}
                          >
                            <code {...props} />
                          </pre>
                        ),
                      a: ({ node, children, ...props }) => (
                        <a
                          style={{ color: 'var(--accent)', textDecoration: 'underline' }}
                          {...props}
                        >
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {msg.text}
                  </ReactMarkdown>
                ) : (
                  msg.text
                )}
              </div>
            ))}

            {isLoading && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  backgroundColor: 'var(--bg-surface)',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--border)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                }}
              >
                <span className="cs-spinner" />
                <span>Replying</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div
            style={{
              padding: '12px',
              backgroundColor: 'var(--bg-surface)',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <input
              type="text"
              className="cs-input"
              style={{ height: '36px', fontSize: '13px' }}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder={t('chatbot_placeholder')}
              aria-label={t('chatbot_placeholder')}
            />
            <button
              type="button"
              className="cs-chat-send"
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
              style={{
                backgroundColor: input.trim() && !isLoading ? 'var(--accent)' : 'var(--bg-inset)',
                color: input.trim() && !isLoading ? '#ffffff' : 'var(--text-muted)',
                cursor: input.trim() && !isLoading ? 'pointer' : 'not-allowed',
              }}
            >
              <Send size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="cs-chat-toggle"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Close CiviBot' : 'Open CiviBot help'}
        >
          {isOpen ? (
            <>
              <X size={16} strokeWidth={1.5} />
              <span>Close</span>
            </>
          ) : (
            <>
              <MessageSquare size={16} strokeWidth={1.5} />
              <span>{t('chatbot_title')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default Chatbot;
